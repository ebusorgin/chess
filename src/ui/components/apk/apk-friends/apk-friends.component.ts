import { Component, EventEmitter, Output } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { DataService } from '../../../data.service';
import {ProfileService} from "../profile.service";

@Component({
  selector: 'app-apk-friends',
  standalone: false,
  templateUrl: './apk-friends.component.html',
  styleUrls: ['./apk-friends.component.css']
})
export class ApkFriendsComponent {
  searchQuery: string = 'Able';

  @Output() page = new EventEmitter<string>();

  constructor(private dataService: DataService, private http: HttpClient,public profile: ProfileService,) {}

  searchFriends() {
    const url = 'http://localhost:4080/user/profile/my';

    const headers = new HttpHeaders({
      'Accept': 'application/json',
      'Authorization': `Bearer ${this.profile.token.trim()}`,
      'Content-Type': 'application/json',
      'X-User-Agent-Override': 'x-chess-android/1.0 (Build 120; Pixel 9 Pro; Android 15) WiFi'
    });

console.log("headers",this.profile.token.trim());
    const options = {
      headers: headers,
      withCredentials: true,
    };
    this.http.get(url,{ ...options,withCredentials:true }).subscribe(
        response => {
          console.log('Response:', response);
        },
        error => {
          console.error('Error:', error);
        }
    );
  }


  inviteFriends(): void {
    console.log('Inviting friends...');
  }
}
