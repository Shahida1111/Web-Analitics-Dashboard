import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { LoginComponent } from './pages/login/login.component';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { SidebarComponent } from './components/sidebar/sidebar.component';
import { DashComponent } from './pages/dash/dash.component';
import { ProductsComponent } from './pages/products/products.component';

const routes: Routes = [
{ path: 'login', component: LoginComponent },
{ path: 'sidebar', component: SidebarComponent },
{ path: 'dashboard', component: DashboardComponent },
{ path: 'dash', component: DashComponent },
{ path: 'products', component: ProductsComponent },
{ path: '', redirectTo: '/login', pathMatch: 'full' }, // Redirects to login on app load
{ path: '**', redirectTo: '/login' } // Wildcard route for any other URL

];

@NgModule({
  imports: [RouterModule.forRoot(routes,{useHash: true})],
  exports: [RouterModule]
})
export class AppRoutingModule { }
