// Cloudflare Workers have no node:http2. The AWS SDK only touches it for HTTP/2, which we don't use.
module.exports = { constants: {}, connect() { throw new Error('http2 is not available in Workers'); } };
