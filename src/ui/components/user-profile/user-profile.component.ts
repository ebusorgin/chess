import {Component, ElementRef, OnDestroy, OnInit, ViewChild} from '@angular/core';
import { HttpHeaders } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import {User} from "../users/users.component";
import {DataService} from "../../data.service";
import {ProfileService} from "../apk/profile.service";
import {environment} from "../../environments/environment";



type EditableUserKeys = 'displayName' | 'avatar' | 'country' | 'bio';

@Component({
  selector: 'app-user-profile',
  templateUrl: './user-profile.component.html',
  styleUrls: ['./user-profile.component.css'],
  standalone: false,
  providers: [ProfileService]
})
export class UserProfileComponent implements OnInit, OnDestroy {
  user!: User;
  isLoading = false;
  error: string = '';
  activeEdit: EditableUserKeys | '' = '';
  showBanForm: boolean = false;
  // userAgent = 'x-chess-android/1.0 (Build 1000 Pixel 9 Pro; Android 15) WiFi`'
  userAgent = 'x-chess-android'
  token:string = '';
  ws!: WebSocket;
  wsMessage: string = '';
  wsMessages: string[] = [];
  logWsMessages: string[] = [];
  logApiMessages: string[] = [];
  connect = false
  private logStreamControllers: AbortController[] = [];

  @ViewChild('tokenTextarea') tokenTextarea!: ElementRef;

  newBan = {
    target: '',
    type: 'user_id',
    applied_to: '',
    expiry: 0
  };
  banTypes = ['user_id', 'ext_uid', 'ip'];
  editableFields: Partial<Record<EditableUserKeys, string>> = {};

  constructor(private profile: ProfileService, private route: ActivatedRoute,private dataService: DataService) {}

  ngOnInit(): void {
    this.loadUserProfile();
  }
  ngOnDestroy(): void {
    this.disconnectWs();
    this.abortLogStreams();
  }
  abortLogStreams(): void {
    this.logStreamControllers.forEach(controller => controller.abort());
    this.logStreamControllers = [];
  }




  disconnectWs(): void {

    if (this.ws) {
      this.ws.close();
      this.connect = false

    }
  }

  sendMessageWs(): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(this.wsMessage);
      console.log("Отправлено:", this.wsMessage);
      this.wsMessages.unshift(`OUT: ${this.wsMessage}`);
    } else {
      console.error("WebSocket не подключен");
    }
  }

  tokenGenerate(){
    this.dataService.sendRequest<{token:string}>('POST', `${environment.apiUrl}/token_create`,{user_id:this.user.userId})
        .subscribe(
            (data) => {
              this.token = data.token
              if (this.token) {
                const textarea = this.tokenTextarea.nativeElement;
                textarea.value = this.token;
                textarea.select();
                try {
                  document.execCommand('copy');

                } catch (err) {
                  console.error('', err);
                }
              }
              console.log("data",data);
            },
            (error) => {
              console.error('Error  data:', error);
              this.error = 'Error removing ban';
            }
        );
  }
  copyToken() {
    if (this.token) {
      const textarea = this.tokenTextarea.nativeElement;
      textarea.value = this.token;
      textarea.select();
      try {
        document.execCommand('copy');

      } catch (err) {
        console.error('', err);
      }
    }
  }
  getResultClass(result: string): string {
    switch (result.toLowerCase()) {
      case 'win': return 'win';
      case 'loss': return 'loss';
      case 'draw': return 'draw';
      case 'interrupt': return 'interrupt';
      default: return '';
    }
  }

  removeBan(banId: number): void {
    this.dataService.sendRequest<User>('POST', `${environment.apiUrl}/delete_ban`,{id:banId})
        .subscribe(
            () => {
              this.user.ban_list = this.user.ban_list.filter(ban => ban.id !== banId);
            },
            (error) => {
              console.error('Error removing ban:', error);
              this.error = 'Error removing ban';
            }
        );
  }

  openAddBan(): void {
    this.showBanForm = true;
  }

  cancelAddBan(): void {
    this.showBanForm = false;
    this.newBan = { target: '', type: '', applied_to: '', expiry: 0 };
  }

  addBan(): void {
    const banData = { ...this.newBan, applied_to: this.user.userId };
    this.dataService.sendRequest<User>('POST', `${environment.apiUrl}/add_ban`,banData)

        .subscribe(
            (response: any) => {
              this.user.ban_list.push({ ...banData, id: response.id, iat: Date.now() });
              this.cancelAddBan();
            },
            (error) => {
              console.error('Error adding ban:', error);
              this.error = 'Error adding ban';
            }
        );
  }
  loadUserProfile(): void {
    this.isLoading = true;
    this.error = '';

    const userId = this.route.snapshot.paramMap.get('id');
    if (!userId) {
      this.error = 'Error: User ID is not provided';
      this.isLoading = false;
      return;
    }
    this.dataService.sendRequest<User>('GET', `${environment.apiUrl}/get_profile`,{id: userId})
        .subscribe(
            (user:User) => {
              this.user = {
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
                finished_games_list: user.finished_games_list.reverse() || [],
                desk_list: user.desk_list || [],
                rating_list: user.rating_list || [],
                ban_list: user.ban_list || [],
              }
              this.isLoading = false;
            },
            (error) => {
              console.error('Error when uploading users:', error);

              this.isLoading = false;
            }
        );
  }

  loadGameHistory(): void {


  }

  openEdit(field: EditableUserKeys): void {

    this.activeEdit = field;
    this.editableFields[field] = this.user[field] || '';
  }

  saveEdit(field: EditableUserKeys): void {
    if (!this.user) return;

    const updatedData: Partial<User> = {
      id: Number(this.user.userId),
      [field]: this.editableFields[field]
    };

    this.dataService.sendRequest<User>('PUT', `${environment.apiUrl}/edit_profile`,updatedData)
        .subscribe(
            (response) => {
              console.log('Server response:', response);
              this.user[field] = this.editableFields[field]!;
              this.closeEdit();
            },
            (error) => {
              console.error('Error saving data:', error);
              this.error = 'Error saving data';
            }
        );
  }

  closeEdit(): void {
    this.activeEdit = '';
  }

  onAvatarChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      const reader = new FileReader();
      reader.onload = (e: any) => {
        this.user.avatar = e.target.result;
      };
      reader.readAsDataURL(file);
    }
    this.closeEdit();
  }
}
