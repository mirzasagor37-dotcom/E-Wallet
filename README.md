# E-Wallet Demo

বাংলা ভাষায় তৈরি একটি static e-wallet prototype। এতে demo login, mock balance, demo-to-demo transfer, deposit/withdraw requests, transaction history এবং admin approval UI আছে।

## Demo accounts

- User: `01700000001` / PIN `1234`
- Second user: `01700000002` / PIN `1234`
- Admin: `admin` / PIN `1234`

## Limitations

This is a front-end-only demonstration. All data is stored in the visitor's browser using Local Storage; accounts, PINs, balances, and admin actions are not secured or shared between visitors. Deposits and withdrawals are simulated and are not verified. Do not use real money or real credentials. A production wallet needs a secure backend, real authentication, an audited ledger, and an authorized payment provider.
