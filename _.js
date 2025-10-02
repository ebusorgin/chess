crypto = require('crypto')
console.log(require('jsonwebtoken').sign({
    userId: 59,
}, '_ec-xCHess4u+h2', {//_ec-xCHess4u+h2
    expiresIn: '12h',
}));


const passwordHash = crypto.createHash('sha256').update('_ec-xCH4DEVu+h/ad').digest('hex');

console.log("password",passwordHash);