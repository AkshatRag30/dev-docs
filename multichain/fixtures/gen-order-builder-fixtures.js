/**
 * One off fixture generator for multi chain plan phase 4 (C3).
 *
 * Builds, hashes and signs orders with the backend's own
 * @endlessdomains/order-builder 0.3.0 (ed-shared-package commit 6b95313, the
 * version Guru's multi chain branch pins), loaded read only from a scratch
 * clone, with ethers v6. Writes JSON that the frontend's ethers v5 port is
 * tested against.
 *
 * Run: node gen.js <path to ed-shared clone> <output json>
 * The key is a fixed throwaway key (the package's own fixture key). Never use it for real orders.
 */
const fs = require('fs')
const path = require('path')
const { Wallet } = require('ethers')

const pkgDir = process.argv[2]
const out = process.argv[3]
const pkg = require(path.join(pkgDir, 'dist', 'index.js'))
const pkgVersion = require(path.join(pkgDir, 'package.json')).version

const KEY = '0x' + '42'.repeat(32)
const wallet = new Wallet(KEY)
const SEAPORT = '0x0000000000000068F116a894984e2DB1123eB395'
const FEE_RECIPIENT = '0xeF519A9DC8e62765B72ad9e22B26Aeb3e4ae5494'
const NOW = 1_700_000_000n
const DAY = 24n * 60n * 60n

const str = (v) => (typeof v === 'bigint' ? v.toString() : v)
const wire = (c) => ({
  offerer: c.offerer,
  zone: c.zone,
  offer: c.offer.map((i) => ({ itemType: i.itemType, token: i.token, identifierOrCriteria: str(i.identifierOrCriteria), startAmount: str(i.startAmount), endAmount: str(i.endAmount) })),
  consideration: c.consideration.map((i) => ({ itemType: i.itemType, token: i.token, identifierOrCriteria: str(i.identifierOrCriteria), startAmount: str(i.startAmount), endAmount: str(i.endAmount), recipient: i.recipient })),
  orderType: c.orderType,
  startTime: str(c.startTime),
  endTime: str(c.endTime),
  zoneHash: c.zoneHash,
  salt: str(c.salt),
  conduitKey: c.conduitKey,
  counter: str(c.counter),
})

// Inputs as plain strings, so the frontend test can feed the same values to its own builder.
const SINGLES = [
  {
    name: 'polygon_ud_erc721_usdt0',
    chainId: 137, domainNft: '0xa9a6A3626993D487d2Dbda3173cf58cA1a9D9e9f', itemType: 2,
    currency: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F', decimals: 6, price: '600',
    tokenId: '53115498937382692782103703677178119840631903773202805882273058578308100329417', counter: '0', salt: '1001', durationDays: 30,
  },
  {
    name: 'base_udbase_erc721_usdc',
    chainId: 8453, domainNft: '0xF6c1b83977DE3dEffC476f5048A0a84d3375d498', itemType: 2,
    currency: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', decimals: 6, price: '25.5',
    tokenId: '12345678901234567890', counter: '3', salt: '1002', durationDays: 7,
  },
  {
    name: 'bnb_spaceid_erc721_usdt18',
    chainId: 56, domainNft: '0xE3b1D32e43Ce8d658368e2CBFF95D57Ef39Be8a6', itemType: 2,
    currency: '0x55d398326f99059fF775485246999027B3197955', decimals: 18, price: '1234.567891234567891234',
    tokenId: '98765432109876543210987654321', counter: '0', salt: '1003', durationDays: 90,
  },
  {
    name: 'ethereum_ens_wrapped_erc1155_usdc',
    chainId: 1, domainNft: '0xD4416b13d2b3a9aBae7AcD5D6C2BbDBE25686401', itemType: 3,
    currency: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', decimals: 6, price: '100',
    tokenId: '35894389512535590296087214917939553148658232315585124151394542155262163632787', counter: '1', salt: '1004', durationDays: 30,
  },
]

function build(input) {
  return pkg.buildOrderComponents({
    seller: wallet.address,
    counter: BigInt(input.counter),
    now: NOW,
    salt: BigInt(input.salt),
    domainNft: input.domainNft,
    tokenId: BigInt(input.tokenId),
    currency: input.currency,
    itemType: input.itemType,
    feeRecipient: FEE_RECIPIENT,
    totalMinorUnits: pkg.parseUnitsMinor(input.price, input.decimals),
    feeBps: 250n,
    durationSeconds: BigInt(input.durationDays) * DAY,
  })
}

async function main() {
  const singles = []
  for (const input of SINGLES) {
    const c = build(input)
    const domain = pkg.seaportDomain(SEAPORT, BigInt(input.chainId))
    const types = { OrderComponents: pkg.EIP712_TYPES.OrderComponents, OfferItem: pkg.EIP712_TYPES.OfferItem, ConsiderationItem: pkg.EIP712_TYPES.ConsiderationItem }
    const signature = await wallet.signTypedData(domain, types, c)
    const recovered = pkg.recoverOrderSigner(c, signature, BigInt(input.chainId), SEAPORT)
    if (recovered !== wallet.address) throw new Error(`${input.name}: package does not recover its own signature`)
    singles.push({
      input,
      components: wire(c),
      orderHash: pkg.computeOrderHash(c),
      digest: pkg.computeDigest(c, BigInt(input.chainId), SEAPORT),
      signature,
    })
  }

  // A bulk tree of 4 on Base (height 2), one signature for all four.
  const bulkInputs = [0, 1, 2, 3].map((i) => ({
    ...SINGLES[1],
    name: `base_bulk_${i}`,
    tokenId: (1000n + BigInt(i)).toString(),
    price: ['10', '20.25', '30', '0.5'][i],
    salt: (2000 + i).toString(),
  }))
  const bulkComponents = bulkInputs.map(build)
  const bulkSignatures = pkg.signBulkOrders(wallet, bulkComponents, 8453n, SEAPORT)
  bulkSignatures.forEach((sig, i) => {
    const parsed = pkg.parseBulkSignature(sig)
    if (pkg.recoverOrderSigner(bulkComponents[i], sig, 8453n, SEAPORT) !== wallet.address) throw new Error(`bulk ${i}: package does not recover its own signature`)
    if (parsed.leafIndex !== i) throw new Error(`bulk ${i}: leaf index ${parsed.leafIndex}`)
  })
  const first = pkg.parseBulkSignature(bulkSignatures[0])
  const root = pkg.computeBulkRoot(pkg.computeOrderHash(bulkComponents[0]), 0, first.proof)

  const fixtures = {
    note: 'Generated by a one off script from @endlessdomains/order-builder (ed-shared-package 6b95313) with ethers v6. Throwaway key 0x42..42. Do not edit by hand.',
    package: `@endlessdomains/order-builder@${pkgVersion} (ed-shared-package 6b95313)`,
    seller: wallet.address,
    seaport: SEAPORT,
    feeRecipient: FEE_RECIPIENT,
    feeBps: 250,
    now: Number(NOW),
    singles,
    bulk: {
      chainId: 8453,
      height: first.height,
      root,
      digest: pkg.computeBulkDigest(root, first.height, 8453n, SEAPORT),
      inputs: bulkInputs,
      components: bulkComponents.map(wire),
      orderHashes: bulkComponents.map(pkg.computeOrderHash),
      proofs: bulkSignatures.map((s) => pkg.parseBulkSignature(s).proof),
      signatures: bulkSignatures,
    },
  }
  fs.writeFileSync(out, JSON.stringify(fixtures, null, 2) + '\n')
  console.log(`wrote ${singles.length} single orders and a bulk tree of ${bulkComponents.length} (height ${first.height}) to ${out}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
