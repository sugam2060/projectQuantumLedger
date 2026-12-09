import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { PRICING_ITEMS, type PricingItem } from '../types';

/** The largest price that fits `integer` columns (about 21 million NPR). */
const MAX_PRICE_PAISA = 2_000_000_000;

export class PricingItemUpdateDto {
  @IsIn(PRICING_ITEMS)
  item!: PricingItem;

  @IsInt()
  @Min(0)
  @Max(MAX_PRICE_PAISA)
  amountPaisa!: number;
}

/** Body of `PUT /platform/pricing`. */
export class UpdatePricingDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(PRICING_ITEMS.length)
  @ArrayUnique((entry: unknown) =>
    typeof entry === 'object' && entry !== null
      ? (entry as { item?: unknown }).item
      : entry,
  )
  @ValidateNested({ each: true })
  @Type(() => PricingItemUpdateDto)
  items!: PricingItemUpdateDto[];
}
