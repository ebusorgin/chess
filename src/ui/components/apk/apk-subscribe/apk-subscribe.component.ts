import { Component, EventEmitter, Output } from '@angular/core';


@Component({
  selector: 'app-apk-subscribe',
  standalone: false,
  templateUrl: './apk-subscribe.component.html',
  styleUrl: './apk-subscribe.component.css'
})
export class ApkSubscribeComponent {
  @Output() page = new EventEmitter<string>();

  getSubscriptionInfo(): string {
    return "X-Chess Subscription Active";
  }

  closeSubscription(): void {
    this.page.emit('main');
  }
}
