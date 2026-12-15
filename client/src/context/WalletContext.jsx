import { createContext, useContext, useEffect, useState } from 'react';
import { ethers } from 'ethers';

const WalletContext = createContext(null);

export const POLYGON_AMOY_CHAIN_HEX = '0x13882'; // 80002
export const POLYGON_AMOY_CHAIN_ID = 80002;

export function WalletProvider({ children }) {
  const [account, setAccount] = useState('');
  const [chainId, setChainId] = useState(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState('');

  const hasMetaMask = typeof window !== 'undefined' && Boolean(window.ethereum);

  useEffect(() => {
    if (!hasMetaMask) return;

    const handleAccounts = (accounts) => {
      setAccount(accounts?.[0] || '');
    };
    const handleChain = (hexChain) => {
      setChainId(parseInt(hexChain, 16));
    };

    window.ethereum
      .request({ method: 'eth_accounts' })
      .then((accounts) => setAccount(accounts?.[0] || ''))
      .catch(() => {});

    window.ethereum
      .request({ method: 'eth_chainId' })
      .then((hex) => setChainId(parseInt(hex, 16)))
      .catch(() => {});

    window.ethereum.on?.('accountsChanged', handleAccounts);
    window.ethereum.on?.('chainChanged', handleChain);

    return () => {
      window.ethereum.removeListener?.('accountsChanged', handleAccounts);
      window.ethereum.removeListener?.('chainChanged', handleChain);
    };
  }, [hasMetaMask]);

  const switchToPolygonAmoy = async () => {
    if (!hasMetaMask) return false;
    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: POLYGON_AMOY_CHAIN_HEX }]
      });
      setChainId(POLYGON_AMOY_CHAIN_ID);
      return true;
    } catch (switchErr) {
      if (switchErr.code === 4902) {
        await window.ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [
            {
              chainId: POLYGON_AMOY_CHAIN_HEX,
              chainName: 'Polygon Amoy Testnet',
              nativeCurrency: { name: 'POL', symbol: 'POL', decimals: 18 },
              rpcUrls: ['https://rpc-amoy.polygon.technology'],
              blockExplorerUrls: ['https://amoy.polygonscan.com']
            }
          ]
        });
        setChainId(POLYGON_AMOY_CHAIN_ID);
        return true;
      }
      throw switchErr;
    }
  };

  const connectWallet = async () => {
    setError('');
    if (!hasMetaMask) {
      setError('MetaMask or an EVM mobile wallet browser was not detected. You can still use Simulated Ledger Mode.');
      return null;
    }

    setConnecting(true);
    try {
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      const selected = accounts?.[0] || '';
      setAccount(selected);
      await switchToPolygonAmoy().catch(() => {});
      return selected;
    } catch (err) {
      setError(err.message || 'Wallet connection cancelled.');
      return null;
    } finally {
      setConnecting(false);
    }
  };

  const getSigner = async () => {
    if (!hasMetaMask || !account) return null;
    const provider = new ethers.BrowserProvider(window.ethereum);
    return provider.getSigner();
  };

  return (
    <WalletContext.Provider
      value={{
        hasMetaMask,
        account,
        chainId,
        isAmoy: chainId === POLYGON_AMOY_CHAIN_ID,
        connecting,
        error,
        connectWallet,
        switchToPolygonAmoy,
        getSigner
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error('useWallet must be used inside WalletProvider');
  return ctx;
}
