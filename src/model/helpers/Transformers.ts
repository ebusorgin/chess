import { ValueTransformer } from "typeorm"


export const BigIntTransformer : {transformer: ValueTransformer} = {
    transformer: {
        to: (value: unknown) => value === null ? null : value
        , from: (value: unknown) => value === null ? null : parseInt(value as string)
    }   
}

export const FloatTransformer : {transformer: ValueTransformer} = {
    transformer: {
        to: (value: unknown) => value === null ? null : value,
        from: (value: unknown) => value === null ? null : parseFloat(value as string)
    }
}

export const BooleanTransformer : {transformer: ValueTransformer} = {

    transformer: {
        to: (value: unknown) => value === null ? null : !!value ? 1 : 0,
        from: (value: unknown) => value === null ? null : !!+(value as number)
    }

}