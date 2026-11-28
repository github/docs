# Payment decision — Dske for you

## Approved operating mode

The owner approved wallet transfer plus cash at reception only. No online gateway is included in the current operational version.

The customer wallet receiver number provided by the owner is `01158395709`. It is displayed as a manual transfer destination. The app records the sender phone and transaction reference, and reception must verify the wallet notification before approving the payment.

## Production boundary

A phone number alone is not a payment API, webhook, or proof of settlement. The application must not create a local barcode or mark a payment as successful when the user is not authenticated or the server cannot persist the record. Payment actions now fail closed when there is no authenticated server user.

## External evidence

The Central Bank of Egypt describes Egyptian mobile wallets as supporting transfers between wallets, merchant/service payments, QR payments, and Request to Pay, but this does not provide an application integration for an arbitrary wallet number:

- https://www.cbe.org.eg/en/payment-systems-and-services/payment-services/mobile-wallet

Paymob advertises online card and wallet acceptance, but an actual integration requires a merchant account and provider credentials/webhook configuration. No such account credentials were provided, so no Paymob gateway is claimed or activated:

- https://paymob.com/
- https://developers.paymob.com/
