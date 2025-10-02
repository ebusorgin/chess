import { FirebaseAuthProvider } from "../../src/providers/auth/FirebaseAuth.provider";


const provider = new FirebaseAuthProvider()

const uid = (process.argv.find(a => a.match('uid=')) || 'uid=').replace('uid=', '')

if(!uid || uid == '') throw new Error('Must use uid=[uid] parameter to obtain email')

;(async () => {

    provider['appInit']()

    const user = await provider.getFirebaseUserByUid(uid)

    console.log(user)

})();