import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { Unidade } from '../../../common/enums/unidade.enum';
import { OrcamentoStatus } from '../../../common/enums/orcamento-status.enum';

export type GranularidadeTemporal = 'dia' | 'mes';

function toStringArray(value: unknown): string[] | undefined {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  const raw = Array.isArray(value) ? value : [value];
  const items = raw
    .flatMap((item) => String(item).split(','))
    .map((s) => s.trim().normalize('NFC'))
    .filter((s) => s !== '');
  return items.length > 0 ? items : undefined;
}

export class FindOrcamentosDashboardDto {
  @ApiPropertyOptional({ example: '2026-01-01' })
  @IsOptional()
  @IsDateString(
    {},
    { message: 'Data inicial deve ter formato válido (YYYY-MM-DD)' },
  )
  dataInicial?: string;

  @ApiPropertyOptional({ example: '2026-06-30' })
  @IsOptional()
  @IsDateString(
    {},
    { message: 'Data final deve ter formato válido (YYYY-MM-DD)' },
  )
  dataFinal?: string;

  @ApiPropertyOptional({ enum: Unidade, isArray: true })
  @IsOptional()
  @Transform(({ value }) => toStringArray(value), { toClassOnly: true })
  @IsArray()
  @IsEnum(Unidade, { each: true })
  unidades?: Unidade[];

  @ApiPropertyOptional({
    description: 'Nomes de vendedor (agrupamento por nome)',
    isArray: true,
  })
  @IsOptional()
  @Transform(({ value }) => toStringArray(value), { toClassOnly: true })
  @IsArray()
  @IsString({ each: true })
  nomesVendedor?: string[];

  @ApiPropertyOptional({
    description: 'Nomes de médico (agrupamento por nome)',
    isArray: true,
  })
  @IsOptional()
  @Transform(({ value }) => toStringArray(value), { toClassOnly: true })
  @IsArray()
  @IsString({ each: true })
  nomesMedico?: string[];

  @ApiPropertyOptional({ enum: OrcamentoStatus, isArray: true })
  @IsOptional()
  @Transform(({ value }) => toStringArray(value), { toClassOnly: true })
  @IsArray()
  @IsEnum(OrcamentoStatus, { each: true })
  status?: OrcamentoStatus[];

  @ApiPropertyOptional({ enum: ['dia', 'mes'], default: 'mes' })
  @IsOptional()
  @IsIn(['dia', 'mes'])
  granularidadeTemporal?: GranularidadeTemporal;

  @ApiPropertyOptional({ default: 10, minimum: 1, maximum: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  topVendedores?: number;
}
