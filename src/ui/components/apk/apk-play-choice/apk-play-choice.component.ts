import {Component, EventEmitter, Output} from '@angular/core';

@Component({
  selector: 'app-apk-play-choice',
  standalone: false,
  templateUrl: './apk-play-choice.component.html',
  styleUrl: './apk-play-choice.component.css'
})
export class ApkPlayChoiceComponent {
  @Output() page = new EventEmitter<string>();

  getSubscriptionInfo(): string {
    return "X-Chess Subscription Active";
  }
  playVsAI(): void {
    console.log("Playing vs AI...");
  }

  playVsFriend(): void {
    console.log("Playing vs Friend...");
  }

  playOnline(): void {
    console.log("Playing Online...");
  }
  closeSubscription(): void {
    this.page.emit('play-choice');
  }
}
