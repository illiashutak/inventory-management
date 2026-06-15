import {
  Body,
  Controller,
  Delete,
  Get,
  MessageEvent,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Sse,
} from '@nestjs/common';
import { Observable, interval, map, merge } from 'rxjs';
import { NotificationsService } from './notifications.service';
import { CreateNotificationDto } from './dto/notification.dto';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get()
  findAll(
    @Query('userId') userId?: string,
    @Query('unread') unread?: string,
    @Query('limit') limit?: string,
  ) {
    return this.service.findAll({
      userId,
      unreadOnly: unread === 'true' || unread === '1',
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Sse('stream')
  stream(): Observable<MessageEvent> {
    const events$ = this.service.stream.pipe(
      map((ev) => ({ data: ev, type: ev.type }) as MessageEvent),
    );
    const heartbeat$ = interval(25_000).pipe(
      map(() => ({ data: { type: 'ping' }, type: 'ping' }) as MessageEvent),
    );
    return merge(events$, heartbeat$);
  }

  @Get('unread-count')
  unreadCount(@Query('userId') userId?: string) {
    return this.service.unreadCount(userId);
  }

  @Post()
  create(@Body() dto: CreateNotificationDto) {
    return this.service.create(dto);
  }

  @Patch(':id/read')
  markRead(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.markRead(id);
  }

  @Patch('read-all')
  markAllRead(@Query('userId') userId?: string) {
    return this.service.markAllRead(userId);
  }

  @Delete('read')
  clearRead(@Query('userId') userId?: string) {
    return this.service.clearRead(userId);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }
}
