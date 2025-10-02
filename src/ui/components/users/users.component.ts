import { Component, OnInit } from '@angular/core';
import { DataService } from '../../data.service';
import {environment} from "../../environments/environment";

export interface Desk {
  wins: number;
  active: number;
  desk_id: string;
}

export interface User {
  id: number;
  userId: string;
  displayName: string;
  bio?: string;
  avatar?: string;
  country?: string;
  hidden?: number;
  createdAt: number;
  lastOnline?: number;
  isOnline: number;
  friend_count: number;
  friends_list: any[];
  game_count: number;
  unfinished_games_count: number;
  finished_games_list: any[];
  desk_list: Desk[];
  rating_list: any[];
  ban_list:any[]
}

@Component({
  selector: 'app-users',
  templateUrl: './users.component.html',
  styleUrls: ['./users.component.css'],
  standalone: false,
})
export class UsersComponent implements OnInit {
  searchQuery: string = '';
  users: User[] = [];
  isLoading = false;
  searchAttempted = false;

  constructor(private dataService: DataService) {}

  ngOnInit() {
    this.getProfiles();
  }

  getProfiles() {
    this.isLoading = true;

    this.dataService.sendRequest<User[]>('GET', `${environment.apiUrl}/get_profiles`)
        .subscribe(
            (response) => {

              this.users = response.map(user => ({
                id: user.id,
                userId: user.userId,
                displayName: user.displayName || 'Unknown',
                bio: user.bio || 'No bio available',
                avatar: user.avatar || './default-avatar.png',
                country: user.country || 'N/A',
                hidden: user.hidden ?? 0,
                createdAt: Number(user.createdAt) || Date.now(),
                lastOnline: Number(user.lastOnline) || 0,
                isOnline: user.isOnline || 0,
                friend_count: Number(user.friend_count) || 0,
                friends_list: user.friends_list || [],
                game_count: Number(user.game_count) || 0,
                unfinished_games_count: Number(user.unfinished_games_count) || 0,
                finished_games_list: user.finished_games_list || [],
                desk_list: user.desk_list || [],
                rating_list: user.rating_list || [],
                ban_list: user.ban_list || [],
              }));
              this.isLoading = false;
            },
            (error) => {
              console.error('Error when uploading users:', error);
              this.users = [];
              this.isLoading = false;
            }
        );
  }

  searchUser(event: Event) {
    event.preventDefault();
    if (!this.searchQuery.trim()) return;

    this.isLoading = true;
    this.searchAttempted = true;
    this.users = [];

    const queryParams = /^\d+$/.test(this.searchQuery)
        ? { id: this.searchQuery }
        : { displayName: this.searchQuery };

    this.dataService.sendRequest<User[]>('GET', `${environment.apiUrl}/find_profile`, {query:this.searchQuery})
        .subscribe(
            (response) => {
              this.users = response || [];
              this.isLoading = false;
            },
            (error) => {
              console.error('Error when receiving user data:', error);
              this.users = [];
              this.isLoading = false;
            }
        );
  }

  viewProfile(userId: number) {
    console.log(`Viewing profile of user ${userId}`);
  }

  editUser(userId: number) {
    console.log(`Editing user ${userId}`);
  }

  deleteUser(userId: number) {
    console.log(`Deleting user ${userId}`);
  }
}
