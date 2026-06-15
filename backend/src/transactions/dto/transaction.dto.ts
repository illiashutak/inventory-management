import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

export enum TransactionType {
  INBOUND = 'INBOUND',
  OUTBOUND = 'OUTBOUND',
}

export class CreateTransactionDto {
  @IsUUID()
  productId!: string;

  @IsEnum(TransactionType)
  type!: TransactionType;

  @IsInt()
  @IsPositive()
  @Type(() => Number)
  quantity!: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Type(() => Number)
  unitPrice?: number;

  @IsOptional() @IsString() @MaxLength(120) reference?: string;
  @IsOptional() @IsString() note?: string;
}
