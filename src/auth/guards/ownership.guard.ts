import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ItemsService } from '../../items/items.service';
import { UserRole } from '../../users/entities/user.entity';

@Injectable()
export class OwnershipGuard implements CanActivate {
  constructor(private itemsService: ItemsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const itemId = request.params.id;

    // Admins bypass ownership checks
    if (user.role === UserRole.ADMIN) {
      return true;
    }

    // Fetch item to verify ownership
    try {
      const item = await this.itemsService.findOne(itemId);

      if (!item) {
        throw new NotFoundException('Item not found');
      }

      // Check if user owns the item
      if (item.ownerId !== user.userId) {
        throw new ForbiddenException(
          'You do not have permission to modify this item',
        );
      }

      return true;
    } catch (error) {
      // If it's already a NestJS exception, rethrow it
      if (error instanceof NotFoundException || error instanceof ForbiddenException) {
        throw error;
      }
      // For any other error (like invalid UUID causing database error), return 404
      throw new NotFoundException('Item not found');
    }
  }
}
