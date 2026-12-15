// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title SkillPassportRegistry
 * @notice Non-transferable (soulbound) work credential registry for Proof-of-Real-Work.
 * @dev Privacy-first design: Stores ONLY cryptographic hashes and verification/revocation/dispute
 *      audit states on-chain. All PII, worker names, phone numbers, job descriptions, and evidence
 *      media remain strictly off-chain.
 */
contract SkillPassportRegistry {
    address public registryAdmin;

    enum CredentialStatus {
        None,
        Valid,
        Disputed,
        Revoked
    }

    struct Contractor {
        bool isRegistered;
        bool isVerified;
        bytes32 businessIdHash;
        uint64 verifiedAt;
    }

    struct WorkCredential {
        bytes32 credentialId;
        bytes32 workerIdHash;      // keccak256(workerId + salt), never raw PII
        address issuer;            // Verified contractor wallet
        bytes32 metadataHash;      // keccak256 of canonical off-chain attestation JSON
        bytes32 evidenceHash;      // SHA-256 / keccak256 of off-chain evidence file (0x0 if none)
        uint64 issuedAt;
        uint64 updatedAt;
        CredentialStatus status;
        string revocationReason;   // Public audit reason if revoked
        bytes32 disputeHash;       // Hash of off-chain dispute details if disputed
    }

    mapping(address => Contractor) public contractors;
    mapping(bytes32 => WorkCredential) private credentials;
    mapping(bytes32 => bytes32[]) private workerCredentialIds;

    // Non-transferability: credentials are permanently bound to workerIdHash.
    // There are intentionally NO transfer, approve, or transferFrom methods.

    event ContractorRegistered(address indexed contractor, bytes32 indexed businessIdHash, uint64 timestamp);
    event ContractorVerificationUpdated(address indexed contractor, bool isVerified, uint64 timestamp);
    event CredentialIssued(
        bytes32 indexed credentialId,
        bytes32 indexed workerIdHash,
        address indexed issuer,
        bytes32 metadataHash,
        bytes32 evidenceHash,
        uint64 issuedAt
    );
    event CredentialRevoked(
        bytes32 indexed credentialId,
        address indexed revokedBy,
        string reason,
        uint64 revokedAt
    );
    event CredentialDisputed(
        bytes32 indexed credentialId,
        bytes32 indexed workerIdHash,
        bytes32 disputeHash,
        uint64 disputedAt
    );
    event DisputeResolved(
        bytes32 indexed credentialId,
        CredentialStatus newStatus,
        uint64 resolvedAt
    );

    error OnlyAdmin();
    error OnlyVerifiedContractor();
    error InvalidInput();
    error CredentialAlreadyExists();
    error CredentialNotFound();
    error CredentialAlreadyRevoked();
    error UnauthorizedIssuerOrAdmin();
    error NonTransferableCredential();

    modifier onlyAdmin() {
        if (msg.sender != registryAdmin) revert OnlyAdmin();
        _;
    }

    modifier onlyVerifiedContractor() {
        if (!contractors[msg.sender].isVerified) revert OnlyVerifiedContractor();
        _;
    }

    constructor() {
        registryAdmin = msg.sender;
    }

    /**
     * @notice Transfer registry admin ownership.
     */
    function transferAdmin(address newAdmin) external onlyAdmin {
        if (newAdmin == address(0)) revert InvalidInput();
        registryAdmin = newAdmin;
    }

    /**
     * @notice Contractor self-registers with a hashed business registration identifier.
     *         Registration alone does NOT grant issuance rights; admin verification is required.
     */
    function registerContractor(bytes32 businessIdHash) external {
        if (businessIdHash == bytes32(0)) revert InvalidInput();
        contractors[msg.sender] = Contractor({
            isRegistered: true,
            isVerified: contractors[msg.sender].isVerified,
            businessIdHash: businessIdHash,
            verifiedAt: contractors[msg.sender].verifiedAt
        });
        emit ContractorRegistered(msg.sender, businessIdHash, uint64(block.timestamp));
    }

    /**
     * @notice Registry admin verifies or suspends a contractor's authorization to issue credentials.
     */
    function setContractorVerified(address contractor, bool verified, bytes32 businessIdHash) external onlyAdmin {
        if (contractor == address(0)) revert InvalidInput();
        Contractor storage c = contractors[contractor];
        if (!c.isRegistered && businessIdHash == bytes32(0)) revert InvalidInput();

        c.isRegistered = true;
        if (businessIdHash != bytes32(0)) {
            c.businessIdHash = businessIdHash;
        }
        c.isVerified = verified;
        c.verifiedAt = verified ? uint64(block.timestamp) : 0;

        emit ContractorVerificationUpdated(contractor, verified, uint64(block.timestamp));
    }

    /**
     * @notice Issue a non-transferable work credential anchored to a worker's hashed ID.
     * @dev Callable ONLY by verified contractors.
     */
    function issueCredential(
        bytes32 credentialId,
        bytes32 workerIdHash,
        bytes32 metadataHash,
        bytes32 evidenceHash
    ) external onlyVerifiedContractor {
        if (credentialId == bytes32(0) || workerIdHash == bytes32(0) || metadataHash == bytes32(0)) {
            revert InvalidInput();
        }
        if (credentials[credentialId].status != CredentialStatus.None) {
            revert CredentialAlreadyExists();
        }

        uint64 nowTs = uint64(block.timestamp);
        credentials[credentialId] = WorkCredential({
            credentialId: credentialId,
            workerIdHash: workerIdHash,
            issuer: msg.sender,
            metadataHash: metadataHash,
            evidenceHash: evidenceHash,
            issuedAt: nowTs,
            updatedAt: nowTs,
            status: CredentialStatus.Valid,
            revocationReason: "",
            disputeHash: bytes32(0)
        });

        workerCredentialIds[workerIdHash].push(credentialId);

        emit CredentialIssued(
            credentialId,
            workerIdHash,
            msg.sender,
            metadataHash,
            evidenceHash,
            nowTs
        );
    }

    /**
     * @notice Revoke a fraudulent or erroneous credential with a mandatory reason.
     * @dev Callable by the original issuing contractor or the registry admin.
     */
    function revokeCredential(bytes32 credentialId, string calldata reason) external {
        WorkCredential storage cred = credentials[credentialId];
        if (cred.status == CredentialStatus.None) revert CredentialNotFound();
        if (cred.status == CredentialStatus.Revoked) revert CredentialAlreadyRevoked();
        if (msg.sender != cred.issuer && msg.sender != registryAdmin) {
            revert UnauthorizedIssuerOrAdmin();
        }
        if (bytes(reason).length == 0) revert InvalidInput();

        uint64 nowTs = uint64(block.timestamp);
        cred.status = CredentialStatus.Revoked;
        cred.revocationReason = reason;
        cred.updatedAt = nowTs;

        emit CredentialRevoked(credentialId, msg.sender, reason, nowTs);
    }

    /**
     * @notice Record a worker-initiated dispute hash against an existing valid credential.
     * @dev In production, submitted via authorized backend/relayer or worker's bound address.
     */
    function flagDispute(bytes32 credentialId, bytes32 workerIdHash, bytes32 disputeHash) external {
        WorkCredential storage cred = credentials[credentialId];
        if (cred.status == CredentialStatus.None) revert CredentialNotFound();
        if (cred.status == CredentialStatus.Revoked) revert CredentialAlreadyRevoked();
        if (cred.workerIdHash != workerIdHash || disputeHash == bytes32(0)) revert InvalidInput();

        uint64 nowTs = uint64(block.timestamp);
        cred.status = CredentialStatus.Disputed;
        cred.disputeHash = disputeHash;
        cred.updatedAt = nowTs;

        emit CredentialDisputed(credentialId, workerIdHash, disputeHash, nowTs);
    }

    /**
     * @notice Resolve an active dispute back to Valid or permanently Revoked.
     */
    function resolveDispute(bytes32 credentialId, bool upholdCredential, string calldata revocationReason) external onlyAdmin {
        WorkCredential storage cred = credentials[credentialId];
        if (cred.status != CredentialStatus.Disputed) revert InvalidInput();

        uint64 nowTs = uint64(block.timestamp);
        if (upholdCredential) {
            cred.status = CredentialStatus.Valid;
        } else {
            if (bytes(revocationReason).length == 0) revert InvalidInput();
            cred.status = CredentialStatus.Revoked;
            cred.revocationReason = revocationReason;
            emit CredentialRevoked(credentialId, msg.sender, revocationReason, nowTs);
        }
        cred.updatedAt = nowTs;
        emit DisputeResolved(credentialId, cred.status, nowTs);
    }

    /**
     * @notice Explicit soulbound/non-transferability indicator (inspired by ERC-5192).
     */
    function isLocked(bytes32 credentialId) external view returns (bool) {
        if (credentials[credentialId].status == CredentialStatus.None) revert CredentialNotFound();
        return true;
    }

    /**
     * @notice Attempted transfer explicitly reverts to guarantee non-transferability.
     */
    function transferCredential(bytes32, bytes32) external pure {
        revert NonTransferableCredential();
    }

    function getCredential(bytes32 credentialId) external view returns (WorkCredential memory) {
        if (credentials[credentialId].status == CredentialStatus.None) revert CredentialNotFound();
        return credentials[credentialId];
    }

    function getWorkerCredentials(bytes32 workerIdHash) external view returns (bytes32[] memory) {
        return workerCredentialIds[workerIdHash];
    }

    function isAuthorizedContractor(address contractor) external view returns (bool) {
        return contractors[contractor].isVerified;
    }
}
