import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';

import { County } from './county.entity';

@Entity({ name: 'sub_counties' })
@Unique('UQ_sub_counties_county_name', ['countyId', 'name'])
@Index('IDX_sub_counties_county_id', ['countyId'])
export class SubCounty {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'county_id', type: 'uuid' })
  countyId: string;

  @ManyToOne(() => County, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'county_id' })
  county: County;

  @Column({
    type: 'varchar',
    length: 50,
  })
  code: string;

  @Column({
    type: 'varchar',
    length: 100,
  })
  name: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
