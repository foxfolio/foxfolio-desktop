import {
  fetchBalanceForWallet,
  rawToNano,
  supportsAutoUpdate,
} from '../../src/modules/wallets';
import { Wallet } from '../../src/modules/wallets.types';

const address = 'nano_3t6k35gi95xu6tergt6p69ck76ogmitsa8mnijtpxm9fkcm736xtoncuohr3';

function wallet(overrides: Partial<Wallet> = {}): Wallet {
  return {
    id: 'id',
    currency: 'XNO',
    quantity: 0,
    address,
    ...overrides,
  };
}

describe('Nano (XNO) wallet auto update', () => {
  test('supports automatic updates for XNO', () => {
    expect(supportsAutoUpdate('XNO')).toBe(true);
    expect(supportsAutoUpdate('BTC')).toBe(true);
  });

  test('converts raw amounts to XNO without floating point arithmetic', () => {
    expect(rawToNano('1000000000000000000000000000000')).toBe(1);
    expect(rawToNano('1500000000000000000000000000000')).toBe(1.5);
    expect(rawToNano('0')).toBe(0);
  });

  test('fetches the balance from the Nano node RPC', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ balance: '1500000000000000000000000000000', receivable: '0' }),
    });
    (global as any).fetch = fetchMock;

    const dispatch = jest.fn();
    await (fetchBalanceForWallet(wallet()) as any)(dispatch);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('https://node.somenano.com/proxy'),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ action: 'account_balance', account: address }),
      })
    );
    expect(dispatch).toHaveBeenCalledWith({
      type: 'EDIT_WALLET',
      id: 'id',
      updatedWallet: expect.objectContaining({ currency: 'XNO', quantity: 1.5 }),
    });
  });

  test('stores the node error message on failure', async () => {
    (global as any).fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ error: 'Account not found' }),
    });

    const dispatch = jest.fn();
    await (fetchBalanceForWallet(wallet()) as any)(dispatch);

    expect(dispatch).toHaveBeenCalledWith({
      type: 'FAILED_WALLET_REQUEST_ACTION',
      id: 'id',
      error: 'Account not found',
    });
  });
});
