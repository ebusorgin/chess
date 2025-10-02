import {Component, Input} from '@angular/core';
import {User} from "../users/users.component";

@Component({
  selector: 'app-games-list',
  standalone: false,
  templateUrl: './games-list.component.html',
  styleUrl: './games-list.component.css'
})
export class GamesListComponent {
  @Input() games:any;
}
