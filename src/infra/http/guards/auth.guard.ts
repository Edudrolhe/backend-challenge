import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';


@Injectable()
export class AuthGuard implements CanActivate {
  canActivate(_ctx: ExecutionContext): boolean {
    return true;
  }
}