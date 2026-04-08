import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

@Entity('items')
export class Item {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ 
    type: 'decimal', 
    precision: 10, 
    scale: 2,
    transformer: {
      to: (value: number) => value,
      from: (value: string) => parseFloat(value)
    }
  })
  price: number;

  @Column({ type: 'varchar', length: 50 })
  condition: string;

  @Column({ type: 'varchar', length: 100 })
  category: string;

  @Column({ type: 'varchar', length: 255 })
  location: string;

  @Column({ type: 'simple-array', nullable: true })
  images?: string[];

  @Column({ type: 'boolean', default: false })
  deliveryAvailable: boolean;

  @Column({ type: 'varchar', length: 20 })
  status: 'available' | 'on hold' | 'sold';

  @Column({ type: 'uuid', nullable: true })
  ownerId: string;

  @ManyToOne(() => User, (user) => user.items, { nullable: true })
  @JoinColumn({ name: 'ownerId' })
  owner: User;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
