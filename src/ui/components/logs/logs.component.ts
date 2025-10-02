import { Component } from '@angular/core';
import { DataService } from "../../data.service";
import { environment } from "../../environments/environment";

@Component({
  selector: 'app-logs',
  templateUrl: './logs.component.html',
  styleUrls: ['./logs.component.css'],
  standalone: false,
})
export class LogsComponent {
  gameId: string = '';
  gameData: GameData | null = null;
  searched: boolean = false;

  constructor(private dataService: DataService) {}

  searchGame() {
    const id = this.gameId.trim();
    if (!id) {
      alert('Please enter the correct batch ID.');
      return;
    }

    this.searched = true;
    this.gameData = null;

    this.dataService.sendRequest('GET', `${environment.apiUrl}/get_game`, { id })
        .subscribe({
          next: (res: any) => {
            this.gameData = {
              id: res.id,
              mode: res.mode,
              createdAt: +res.createdAt,
              updatedAt: +res.updatedAt,
              finished: res.finished === 1,
              drawn: res.drawn === 1,
              winnerId: +res.winnerId,
              players: res.players,
              moveHistory: res.movehistory,
              finishedInfo: res.finishedinfo
            };
          },
          error: err => {
            console.error('Error loading game data:', err);
            this.gameData = null;
          }
        });
  }
}

export interface GameData {
  id: number;
  mode: string;
  createdAt: number;
  updatedAt: number;
  finished: boolean;
  drawn: boolean;
  winnerId: number;
  players: Array<{
    userId: number;
    position: string;
    resigned: number;
  }>;
  moveHistory: Array<{
    orderNum: number;
    by: string;
    move: string;
    result: string;
    iat: number;
  }>;
  finishedInfo: Array<{
    userId: number;
    result: string;
    reason: string;
  }>;
}
