import algosdk from 'algosdk';
import type { Wallet } from '@wormhole-labs/wallet-aggregator-core';
import { PeraWallet } from '@wormhole-labs/wallet-aggregator-algorand';
import config from 'config';

import type { Chain, Network } from '@wormhole-foundation/sdk';
import type {
  AlgorandChains,
  AlgorandUnsignedTransaction,
} from '@wormhole-foundation/sdk-algorand';

// this might be unnecessary
const getWalletName = (wallet: Wallet) =>
  wallet.getName().toLowerCase().replaceAll('wallet', '').trim();

const pera = new PeraWallet({
  node: {
    url: 'https://xna-mainnet-api.algonode.cloud',
    token: 'a_token',
  },
  peraOptions: {
    chainId: 416002,
  },
});

export function fetchOptions(chain: Chain) {
  if (chain === 'Algorand') {
    const wallets: Wallet[] = [pera];

    return wallets.reduce((acc, w) => {
      acc[getWalletName(w)] = w;
      return acc;
    }, {} as Record<string, Wallet>);
  }

  throw new Error(`Unsupported chain: ${chain}`);
}

/**
 * Signs and sends a transaction while waiting for confirmation.
 */
export async function signAndSendTransaction(
  request: any,
  wallet: Wallet | undefined,
) {
  if (!wallet) throw new Error('Wallet not found');
  const rpc = config.rpcs[request.chain];
  if (!rpc) throw new Error(`${request.chain} RPC not found`);

  const algod = new algosdk.Algodv2('', rpc, '');

  // Step 1: Sign
  const signed = (await wallet.signTransaction(
    request.tx,
  )) as AlgorandUnsignedTransaction<Network, AlgorandChains>[];

  // Step 2: Send
  const toSend = signed
    .filter((tx) => tx !== null)
    .map((t) => Buffer.from(t!, 'base64'));
  const { txId } = await algod.sendRawTransaction(toSend).do();

  // Step 3: Confirm
  const waitRounds = 1000;
  try {
    const confirmedTxn = await algosdk.waitForConfirmation(
      algod,
      txId,
      waitRounds,
    );
    console.log('confirmedTxn', confirmedTxn);
    return txId;
  } catch (e) {
    console.error('Transaction failed or timed out:', e);
    throw e;
  }
}
