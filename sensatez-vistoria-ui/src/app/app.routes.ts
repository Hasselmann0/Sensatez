import { Routes } from '@angular/router';
import { authGuard } from './presentation/guards/auth.guard';
import { InspectionCoverPage } from './presentation/pages/inspection-cover/inspection-cover.page';
import { InspectionWorkspacePage } from './presentation/pages/inspection-workspace/inspection-workspace.page';
import { InspectionsListPage } from './presentation/pages/inspections-list/inspections-list.page';
import { LoginPage } from './presentation/pages/login/login.page';

export const routes: Routes = [
  {
    path: 'login',
    component: LoginPage
  },
  {
    path: 'vistorias',
    canActivate: [authGuard],
    component: InspectionsListPage
  },
  {
    path: 'vistorias/nova',
    canActivate: [authGuard],
    component: InspectionCoverPage
  },
  {
    path: 'vistorias/:id/capa',
    canActivate: [authGuard],
    component: InspectionCoverPage
  },
  {
    path: 'vistorias/:id',
    canActivate: [authGuard],
    component: InspectionWorkspacePage
  },
  {
    path: '',
    redirectTo: 'vistorias',
    pathMatch: 'full'
  },
  {
    path: '**',
    redirectTo: 'vistorias'
  }
];
