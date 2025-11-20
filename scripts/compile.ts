import fs from 'fs';
import solc from 'solc';
import path from 'path';

function compileContract(contractPath: string) {
  const source = fs.readFileSync(contractPath, 'utf8');
  const contractName = path.basename(contractPath, '.sol');

  const input = {
    language: 'Solidity',
    sources: {
      [`${contractName}.sol`]: {
        content: source,
      },
    },
    settings: {
      outputSelection: {
        '*': {
          '*': ['abi', 'evm.bytecode'],
        },
      },
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  };

  const output = JSON.parse(solc.compile(JSON.stringify(input)));

  if (output.errors) {
    output.errors.forEach((err: any) => {
      console.error(err.formattedMessage);
    });
    if (output.errors.some((err: any) => err.severity === 'error')) {
      throw new Error('Compilation failed');
    }
  }

  const contract = output.contracts[`${contractName}.sol`][contractName];
  const abi = contract.abi;
  const bytecode = '0x' + contract.evm.bytecode.object;

  const outputDir = './build';
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir);
  }

  fs.writeFileSync(
    path.join(outputDir, `${contractName}.abi.json`),
    JSON.stringify(abi, null, 2)
  );

  fs.writeFileSync(
    path.join(outputDir, `${contractName}.bin`),
    bytecode
  );

  console.log(`✅ Compiled ${contractName}`);
  console.log(`ABI: ${outputDir}/${contractName}.abi.json`);
  console.log(`Bytecode: ${outputDir}/${contractName}.bin`);

  return { abi, bytecode };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { abi, bytecode } = compileContract('./contracts/DailyCheckIn.sol');
  console.log('\n📦 Contract compiled successfully!');
}

export { compileContract };
