import { Module } from "@nestjs/common";
import { FoodModule } from "src/modules/food/food.module";
import { StoreController } from "./controller/store.controller";

@Module({
  imports: [FoodModule],
  controllers: [StoreController],
})
export class StoreModule {}
