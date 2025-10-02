import { Controller, Get } from "@nestjs/common";
import { AsyncAPIContextProvider } from "../../providers/doc/AsyncAPIContext.provider";
import { ApiExcludeEndpoint } from "@nestjs/swagger";


@Controller('async-api')
export class AsyncAPIController {

    constructor(
        private provider: AsyncAPIContextProvider
    ){}

    @Get()
    @ApiExcludeEndpoint()
    async getDoc(){
        return this.provider.html
    }

}