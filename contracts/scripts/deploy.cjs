const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying SkillPassportRegistry with account:", deployer.address);

  const Registry = await hre.ethers.getContractFactory("SkillPassportRegistry");
  const registry = await Registry.deploy();
  await registry.waitForDeployment();

  const address = await registry.getAddress();
  console.log("SkillPassportRegistry deployed to:", address);
  console.log("Network:", hre.network.name, "Chain ID:", (await hre.ethers.provider.getNetwork()).chainId.toString());
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
