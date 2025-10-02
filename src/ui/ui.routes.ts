import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import {UsersComponent} from "./components/users/users.component";
import {HomeComponent} from "./components/home/home.component";
import {UserProfileComponent} from "./components/user-profile/user-profile.component";
import {FeedbacksComponent} from "./components/feedbacks/feedbacks.component";
import {LogsComponent} from "./components/logs/logs.component";
import {AuthComponent} from "./components/auth/auth.component";
import {SettingsComponent} from "./components/settings/settings.component";
import {MetricsComponent} from "./components/metrics/metrics.component";


export const routes: Routes = [
    { path: '', component: HomeComponent },
    { path: 'users', component: UsersComponent },
    { path: 'profile/:id', component: UserProfileComponent },
    { path: 'feedbacks', component: FeedbacksComponent },
    { path: 'logs', component: LogsComponent },
    { path: 'auth', component: AuthComponent },

    // { path: 'games', component: GamesComponent },
    { path: 'metrics', component: MetricsComponent },
    { path: 'settings', component: SettingsComponent },
    { path: '**', component: HomeComponent},

];

@NgModule({
    imports: [RouterModule.forRoot(routes)],
    exports: [RouterModule]
})
export class UiRoutingModule {}
