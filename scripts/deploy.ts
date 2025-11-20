import { createWalletClient, createPublicClient, http, type Address } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { base, baseSepolia } from 'viem/chains';
import fs from 'fs';

interface DeploymentResult {
  address: Address;
  transactionHash: string;
  gasUsed: bigint;
}

async function deploy(network: 'mainnet' | 'testnet' = 'testnet'): Promise<DeploymentResult> {
  const privateKey = process.env.DEPLOYER_PRIVATE_KEY;
  
  if (!privateKey) {
    throw new Error('DEPLOYER_PRIVATE_KEY environment variable is required');
  }

  const abi = JSON.parse(
    fs.readFileSync('./build/DailyCheckIn.abi.json', 'utf8')
  );
  const bytecode = fs.readFileSync('./build/DailyCheckIn.bin', 'utf8') as `0x${string}`;

  const chain = network === 'mainnet' ? base : baseSepolia;
  const account = privateKeyToAccount(privateKey as `0x${string}`);

  const publicClient = createPublicClient({
    chain,
    transport: http(),
  });

  const walletClient = createWalletClient({
    account,
    chain,
    transport: http(),
  });

  console.log(`\n🚀 Deploying to ${network === 'mainnet' ? 'Base Mainnet' : 'Base Sepolia'}`);
  console.log(`📬 Deploying from: ${account.address}`);

  const hash = await walletClient.deployContract({
    abi,
    bytecode,
    account,
    args: [],
  });

  console.log(`📝 Transaction hash: ${hash}`);

  const receipt = await publicClient.waitForTransactionReceipt({ hash });

  if (!receipt.contractAddress) {
    throw new Error('Contract deployment failed - no address returned');
  }

  console.log(`\n✅ Contract deployed successfully!`);
  console.log(`📍 Address: ${receipt.contractAddress}`);
  console.log(`⛽ Gas used: ${receipt.gasUsed.toString()}`);

  const deploymentInfo = {
    network,
    contractAddress: receipt.contractAddress,
    transactionHash: hash,
    deployerAddress: account.address,
    gasUsed: receipt.gasUsed.toString(),
    deployedAt: new Date().toISOString(),
  };

  fs.writeFileSync(
    `./deployment-${network}.json`,
    JSON.stringify(deploymentInfo, null, 2)
  );

  console.log(`💾 Deployment info saved to deployment-${network}.json`);

  return {
    address: receipt.contractAddress,
    transactionHash: hash,
    gasUsed: receipt.gasUsed,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const network = (process.argv[2] as 'mainnet' | 'testnet') || 'testnet';
  
  deploy(network)
    .then(result => {
      console.log('\n🎉 Deployment complete!');
      process.exit(0);
    })
    .catch(error => {
      console.error('\n❌ Deployment failed:', error);
      process.exit(1);
    });
}

export { deploy };
