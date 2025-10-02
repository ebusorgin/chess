import { createJWTAuthToken } from "../src/providers/guards/JWTAuth.provider"


const userId = (process.argv.find(a => a.match('id=')) || 'id=').replace('id=', '')

if(!+userId) throw new Error('Must use id=[userId] parameter to obtain JWT auth token')

const token = createJWTAuthToken(userId)

console.log(token)