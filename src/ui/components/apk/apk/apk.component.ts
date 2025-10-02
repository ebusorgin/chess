import {Component, ElementRef, Input, OnDestroy, OnInit, ViewChild} from '@angular/core';
import {User} from "../../users/users.component";
import {DataService} from "../../../data.service";
import {ProfileService} from "../profile.service";
import {environment} from "../../../environments/environment";

@Component({
  selector: 'app-apk',
  standalone: false,
  templateUrl: './apk.component.html',
  styleUrl: './apk.component.css',
})
export class ApkComponent implements OnInit, OnDestroy  {

  private logStreamControllers: AbortController[] = [];
  ws!: WebSocket;
  connect = false
  isLoading = false;
  error: string = '';
  // userAgent = 'x-chess-android/1.0 (Build 1000 Pixel 9 Pro; Android 15) WiFi`'

  @ViewChild('tokenTextarea') tokenTextarea!: ElementRef;
  @Input() user!: User;


  constructor(private dataService: DataService,public profile: ProfileService,) { }

  sendMessageWs(): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(this.profile.wsMessage);
      console.log("Отправлено:", this.profile.wsMessage);
      this.profile.wsMessages.unshift(`OUT: ${this.profile.wsMessage}`);
    } else {
      console.error("WebSocket не подключен");
    }
  }


  copyToken() {
    if (this.profile.token) {
      const textarea = this.tokenTextarea.nativeElement;
      textarea.value = this.profile.token;
      textarea.select();
      try {
        document.execCommand('copy');

      } catch (err) {
        console.error('', err);
      }
    }
  }
  loadWsLogs(type: string): void {
    const url = `${environment.logsUrl}/log/${type}?pass=datloggothands&userId=${this.user.userId}&lines=20`;
    const abortController = new AbortController();
    this.logStreamControllers.push(abortController);

    fetch(url, { signal: abortController.signal })
        .then(response => {
          if (!response.body) throw new Error("Поток данных отсутствует");

          const reader = response.body.getReader();
          const decoder = new TextDecoder();

          const processStream = () => {
            if (abortController.signal.aborted) return;

            reader.read().then(({ done, value }) => {
              if (done || abortController.signal.aborted) return;

              const text = decoder.decode(value, { stream: true });
              const newLogs = text.split("\n").filter(line => line.trim() !== "");

              if (type === 'ws') {
                this.profile.logWsMessages = [...newLogs, ...this.profile.logWsMessages].slice(0, 100);
              }
              if (type === 'api') {
                this.profile.logApiMessages = [...newLogs, ...this.profile.logApiMessages].slice(0, 100);
              }

              processStream();
            }).catch(error => {
              if (error.name !== "AbortError") {
                console.error("Error reading the stream:", error);
              }
            });
          };

          processStream();
        })
        .catch(error => {
          if (error.name !== "AbortError") {
            console.error("Error loading logs:", error);
            this.profile.logWsMessages = ["ERROR DOWNLOAD LOGS"];
            this.profile.logApiMessages = ["ERROR DOWNLOAD LOGS"];
          }
        });
  }

  ngOnInit(): void {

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
      this.connect = false;
    }
  }

  tokenGenerate(){
    this.dataService.sendRequest('POST', `${environment.apiUrl}/token_create`,{user_id:this.user.userId})
        .subscribe(
            (data:any) => {
              this.profile.token = data.token
              if (this.profile.token) {
                const textarea = this.tokenTextarea.nativeElement;
                textarea.value = this.profile.token;
                textarea.select();
                try {
                  document.execCommand('copy');

                } catch (err) {
                  console.error('', err);
                }
              }
              this.loadWsLogs('ws')
              this.loadWsLogs('api')
              console.log("data",data);
            },
            (error:any) => {
              console.error('Error  data:', error);
              this.error = 'Error removing ban';
            }
        );
  }
}
