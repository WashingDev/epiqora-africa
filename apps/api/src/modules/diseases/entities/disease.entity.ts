import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import { DiseaseClassification } from './disease-classification.entity';

@Entity({ name: 'diseases' })
@Index('IDX_diseases_classification_id', ['classificationId'])
export class Disease {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'classification_id', type: 'uuid' })
  classificationId: string;

  @ManyToOne(() => DiseaseClassification, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'classification_id' })
  classification: DiseaseClassification;

  @Column({
    type: 'varchar',
    length: 50,
    unique: true,
  })
  code: string;

  @Column({
    type: 'varchar',
    length: 150,
  })
  name: string;

  @Column({
    name: 'icd10_code',
    type: 'varchar',
    length: 20,
    nullable: true,
  })
  icd10Code: string | null;

  @Column({
    name: 'icd11_code',
    type: 'varchar',
    length: 20,
    nullable: true,
  })
  icd11Code: string | null;

  @Column({
    name: 'who_priority',
    type: 'boolean',
    default: false,
  })
  whoPriority: boolean;

  @Column({
    name: 'mandatory_reporting',
    type: 'boolean',
    default: true,
  })
  mandatoryReporting: boolean;

  @Column({
    name: 'transmission_route',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  transmissionRoute: string | null;

  @Column({
    name: 'incubation_days_min',
    type: 'integer',
    nullable: true,
  })
  incubationDaysMin: number | null;

  @Column({
    name: 'incubation_days_max',
    type: 'integer',
    nullable: true,
  })
  incubationDaysMax: number | null;

  @Column({
    name: 'is_active',
    type: 'boolean',
    default: true,
  })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
