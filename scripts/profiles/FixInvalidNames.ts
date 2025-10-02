import { Raw } from "typeorm";
import { DbProfile } from "../../src/model/db/Profile.dbmodel";
import { ProfilesFactory } from "../../src/providers/factory/Profiles.factory";
import { PROFILE_DISPLAY_NAME_MIN_LENGTH } from "../../src/constants/Profiles.constants";

const profiles = new ProfilesFactory()

;(async() => {

    await profiles.init()

    // fix profiles of invalid length
    const invalidLen = await profiles['db'].getMany(DbProfile, {
        where: {
            displayName: Raw((alias) => `LENGTH(${alias}) < :len`, { len: PROFILE_DISPLAY_NAME_MIN_LENGTH })
        }
    })

    console.log('Found', invalidLen.length, 'profile names of invalid length, updating...')
    for(let profile of invalidLen) await profiles.editProfile(profile.userId, { displayName: profiles.getRandomDisplayName() })

    //...

    await profiles.destroy()

    console.log('Done!')

})();