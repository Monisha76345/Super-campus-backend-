import { Module } from "@nestjs/common";
import { FoodModule } from "src/modules/food/food.module";
import { StoreController } from "./controller/store.controller";
import { StoreService } from "./service/store.service";

@Module({
  imports: [FoodModule],
  controllers: [StoreController],
  providers: [StoreService],
})
export class StoreModule {}
