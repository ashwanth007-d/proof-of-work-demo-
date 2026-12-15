import { ethers } from 'ethers';
import { config } from '../config.js';

export const POLYGON_AMOY_CHAIN_ID = 80002;

export const SKILL_PASSPORT_ABI = [
  'function registerContractor(bytes32 businessIdHash) external',
  'function setContractorVerified(address contractor, bool verified, bytes32 businessIdHash) external',
  'function issueCredential(bytes32 credentialId, bytes32 workerIdHash, bytes32 metadataHash, bytes32 evidenceHash) external',
  'function revokeCredential(bytes32 credentialId, string calldata reason) external',
  'function flagDispute(bytes32 credentialId, bytes32 workerIdHash, bytes32 disputeHash) external',
  'function isAuthorizedContractor(address contractor) external view returns (bool)',
  'function isLocked(bytes32 credentialId) external view returns (bool)',
  'function getCredential(bytes32 credentialId) external view returns (tuple(bytes32 credentialId, bytes32 workerIdHash, address issuer, bytes32 metadataHash, bytes32 evidenceHash, uint64 issuedAt, uint64 updatedAt, uint8 status, string revocationReason, bytes32 disputeHash))'
];

export function computeWorkerDidHash(workerId) {
  return ethers.keccak256(ethers.toUtf8Bytes(`porw:worker:${workerId}`));
}

export function computeBusinessIdHash(tradeLicenseNo) {
  return ethers.keccak256(ethers.toUtf8Bytes(`porw:contractor:${tradeLicenseNo.trim().toUpperCase()}`));
}

export function computeCredentialHashId(credentialId) {
  return ethers.keccak256(ethers.toUtf8Bytes(`porw:cred:${credentialId}`));
}

export function computeMetadataHash(payload) {
  // Canonical deterministic digest without private worker PII
  const canonical = JSON.stringify({
    workerDidHash: payload.workerDidHash,
    contractorId: payload.contractorId,
    jobTitle: payload.jobTitle,
    skillTags: [...(payload.skillTags || [])].sort(),
    completionDate: payload.completionDate,
    hoursWorked: Number(payload.hoursWorked || 0),
    evidenceSha256: payload.evidenceSha256 || ''
  });
  return ethers.keccak256(ethers.toUtf8Bytes(canonical));
}

export function computeEvidenceBytes32(sha256Hex) {
  if (!sha256Hex) return ethers.ZeroHash;
  return ethers.keccak256(ethers.toUtf8Bytes(`sha256:${sha256Hex}`));
}

export function computeDisputeHash(credentialId, reason, details) {
  return ethers.keccak256(
    ethers.toUtf8Bytes(JSON.stringify({ credentialId, reason, details: details || '' }))
  );
}

export function isLivePolygonConfigured() {
  return Boolean(
    config.polygonAmoyRpcUrl &&
    config.contractAddress &&
    ethers.isAddress(config.contractAddress)
  );
}

export function getBlockchainStatus() {
  const hasRpcAndContract = isLivePolygonConfigured();
  const hasRelayer = Boolean(config.relayerPrivateKey);
  return {
    chainId: POLYGON_AMOY_CHAIN_ID,
    networkName: 'Polygon Amoy Testnet',
    contractAddress: config.contractAddress || null,
    rpcConfigured: Boolean(config.polygonAmoyRpcUrl),
    relayerConfigured: hasRelayer,
    mode: hasRpcAndContract ? 'polygon_amoy' : 'simulated',
    honestyNotice: hasRpcAndContract
      ? 'Polygon Amoy RPC and contract address configured. Client-signed or relayer transactions anchor credential hashes on-chain.'
      : 'Running in Simulated Ledger Mode: deterministic cryptographic hashes are computed, but no transaction is broadcast to Polygon Amoy until RPC and CONTRACT_ADDRESS are configured.'
  };
}

/**
 * Verifies a client-submitted MetaMask transaction hash against Polygon Amoy RPC
 * when configured. Never fakes on-chain verification.
 */
export async function verifyClientTransaction(txHash) {
  if (!txHash) {
    return { verified: false, reason: 'No transaction hash supplied' };
  }
  if (!isLivePolygonConfigured()) {
    return {
      verified: false,
      reason: 'Polygon Amoy RPC or CONTRACT_ADDRESS is not configured on the server; cannot verify on-chain receipt.'
    };
  }

  try {
    const provider = new ethers.JsonRpcProvider(config.polygonAmoyRpcUrl, POLYGON_AMOY_CHAIN_ID);
    const receipt = await provider.getTransactionReceipt(txHash);
    if (!receipt) {
      return { verified: false, reason: 'Transaction receipt not found yet on Polygon Amoy.' };
    }
    if (receipt.status !== 1) {
      return { verified: false, reason: 'Transaction reverted on-chain.' };
    }
    if (
      receipt.to &&
      receipt.to.toLowerCase() !== config.contractAddress.toLowerCase()
    ) {
      return { verified: false, reason: 'Transaction target does not match configured SkillPassportRegistry.' };
    }
    return {
      verified: true,
      txHash: receipt.hash,
      blockNumber: receipt.blockNumber,
      contractAddress: config.contractAddress
    };
  } catch (error) {
    return {
      verified: false,
      reason: `RPC verification failed: ${error.message}`
    };
  }
}

/**
 * Records credential issuance via relayer (if fully configured) or cleanly returns
 * simulated off-chain ledger metadata without faking txHash.
 */
export async function anchorCredentialIssuance({
  credentialHashId,
  workerDidHash,
  metadataHash,
  evidenceSha256,
  clientTxHash
}) {
  if (clientTxHash) {
    const check = await verifyClientTransaction(clientTxHash);
    if (check.verified) {
      return {
        blockchainMode: 'polygon_amoy',
        isOnChain: true,
        chainId: POLYGON_AMOY_CHAIN_ID,
        contractAddress: check.contractAddress,
        txHash: check.txHash,
        blockNumber: check.blockNumber
      };
    }
  }

  if (isLivePolygonConfigured() && config.relayerPrivateKey) {
    const provider = new ethers.JsonRpcProvider(config.polygonAmoyRpcUrl, POLYGON_AMOY_CHAIN_ID);
    const wallet = new ethers.Wallet(config.relayerPrivateKey, provider);
    const contract = new ethers.Contract(config.contractAddress, SKILL_PASSPORT_ABI, wallet);
    const tx = await contract.issueCredential(
      credentialHashId,
      workerDidHash,
      metadataHash,
      computeEvidenceBytes32(evidenceSha256)
    );
    const receipt = await tx.wait();
    return {
      blockchainMode: 'polygon_amoy',
      isOnChain: true,
      chainId: POLYGON_AMOY_CHAIN_ID,
      contractAddress: config.contractAddress,
      txHash: receipt.hash,
      blockNumber: receipt.blockNumber
    };
  }

  return {
    blockchainMode: 'simulated',
    isOnChain: false,
    chainId: POLYGON_AMOY_CHAIN_ID,
    contractAddress: config.contractAddress || '',
    txHash: '',
    blockNumber: 0
  };
}
