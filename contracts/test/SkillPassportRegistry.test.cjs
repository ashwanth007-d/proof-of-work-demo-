const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("SkillPassportRegistry", function () {
  async function deployFixture() {
    const [admin, contractor, unverifiedUser, otherUser] = await ethers.getSigners();
    const Registry = await ethers.getContractFactory("SkillPassportRegistry");
    const registry = await Registry.deploy();
    await registry.waitForDeployment();
    return { registry, admin, contractor, unverifiedUser, otherUser };
  }

  const sampleBusinessHash = ethers.keccak256(ethers.toUtf8Bytes("APEX-ELEC-REG-2026"));
  const raviWorkerHash = ethers.keccak256(ethers.toUtf8Bytes("worker:ravi-001"));
  const otherWorkerHash = ethers.keccak256(ethers.toUtf8Bytes("worker:other-999"));
  const credId = ethers.keccak256(ethers.toUtf8Bytes("cred-001"));
  const metadataHash = ethers.keccak256(ethers.toUtf8Bytes("{\"job\":\"3-phase panel installation\"}"));
  const evidenceHash = ethers.keccak256(ethers.toUtf8Bytes("sha256-photo-bytes"));
  const disputeHash = ethers.keccak256(ethers.toUtf8Bytes("dispute:wrong-hours"));

  it("blocks ordinary or unverified contractors from issuing credentials", async function () {
    const { registry, contractor, unverifiedUser } = await deployFixture();

    await registry.connect(contractor).registerContractor(sampleBusinessHash);
    expect(await registry.isAuthorizedContractor(contractor.address)).to.equal(false);

    await expect(
      registry.connect(contractor).issueCredential(credId, raviWorkerHash, metadataHash, evidenceHash)
    ).to.be.revertedWithCustomError(registry, "OnlyVerifiedContractor");

    await expect(
      registry.connect(unverifiedUser).issueCredential(credId, raviWorkerHash, metadataHash, evidenceHash)
    ).to.be.revertedWithCustomError(registry, "OnlyVerifiedContractor");
  });

  it("allows verified contractors to issue non-transferable credentials", async function () {
    const { registry, admin, contractor } = await deployFixture();

    await registry.connect(contractor).registerContractor(sampleBusinessHash);
    await registry.connect(admin).setContractorVerified(contractor.address, true, sampleBusinessHash);
    expect(await registry.isAuthorizedContractor(contractor.address)).to.equal(true);

    await expect(
      registry.connect(contractor).issueCredential(credId, raviWorkerHash, metadataHash, evidenceHash)
    ).to.emit(registry, "CredentialIssued");

    const cred = await registry.getCredential(credId);
    expect(cred.workerIdHash).to.equal(raviWorkerHash);
    expect(cred.issuer).to.equal(contractor.address);
    expect(cred.status).to.equal(1n); // Valid
    expect(await registry.isLocked(credId)).to.equal(true);

    await expect(
      registry.transferCredential(credId, otherWorkerHash)
    ).to.be.revertedWithCustomError(registry, "NonTransferableCredential");
  });

  it("supports revocation by issuer with mandatory reason", async function () {
    const { registry, admin, contractor, otherUser } = await deployFixture();

    await registry.connect(admin).setContractorVerified(contractor.address, true, sampleBusinessHash);
    await registry.connect(contractor).issueCredential(credId, raviWorkerHash, metadataHash, evidenceHash);

    await expect(
      registry.connect(otherUser).revokeCredential(credId, "Unauthorized revoke attempt")
    ).to.be.revertedWithCustomError(registry, "UnauthorizedIssuerOrAdmin");

    await expect(
      registry.connect(contractor).revokeCredential(credId, "")
    ).to.be.revertedWithCustomError(registry, "InvalidInput");

    await expect(
      registry.connect(contractor).revokeCredential(credId, "Duplicate entry submitted in error")
    ).to.emit(registry, "CredentialRevoked");

    const cred = await registry.getCredential(credId);
    expect(cred.status).to.equal(3n); // Revoked
    expect(cred.revocationReason).to.equal("Duplicate entry submitted in error");
  });

  it("supports flagging and resolving disputes", async function () {
    const { registry, admin, contractor } = await deployFixture();

    await registry.connect(admin).setContractorVerified(contractor.address, true, sampleBusinessHash);
    await registry.connect(contractor).issueCredential(credId, raviWorkerHash, metadataHash, evidenceHash);

    await expect(
      registry.flagDispute(credId, raviWorkerHash, disputeHash)
    ).to.emit(registry, "CredentialDisputed");

    let cred = await registry.getCredential(credId);
    expect(cred.status).to.equal(2n); // Disputed

    await expect(
      registry.connect(admin).resolveDispute(credId, false, "Confirmed inaccurate job scope")
    ).to.emit(registry, "DisputeResolved");

    cred = await registry.getCredential(credId);
    expect(cred.status).to.equal(3n); // Revoked
  });
});
