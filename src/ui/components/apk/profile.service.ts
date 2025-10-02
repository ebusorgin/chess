import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class ProfileService {
  userAgent = 'x-chess-android'
  token:string = '';

  wsMessage: string = '';
  wsMessages: string[] = [];
  logWsMessages: string[] = [];
  logApiMessages: string[] = [];
  constructor() { }
}
