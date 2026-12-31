import { Routes } from '@angular/router';
import { Home } from './features/home/home';
import { AdminLogin } from './features/admin/login/admin-login';
import { AdminDashboard } from './features/admin/dashboard/admin-dashboard';
import { AdminWorkshops } from './features/admin/workshops/admin-workshops';
import { AdminResources } from './features/admin/resources/admin-resources';
import { AdminMessages } from './features/admin/messages/admin-messages';
import { AdminBlog } from './features/admin/blog/admin-blog';
import { AdminCourses } from './features/admin/courses/admin-courses';
import { AdminFeatured } from './features/admin/featured/admin-featured';
import { AdminSettings } from './features/admin/settings/admin-settings';
import { AdminEnquiries } from './features/admin/enquiries/admin-enquiries';
import { AdminDiscounts } from './features/admin/discounts/admin-discounts';

export const routes: Routes = [
  { path: '', component: Home, title: 'Home' },
  { path: 'home', redirectTo: '', pathMatch: 'full' },
  { path: 'admin/login', component: AdminLogin, title: 'Admin Login' },
  {
    path: 'admin',
    component: AdminDashboard,
    title: 'Admin Dashboard',
    children: [
      { path: '', redirectTo: 'workshops', pathMatch: 'full' },
      { path: 'workshops', component: AdminWorkshops, title: 'Manage Workshops' },
      { path: 'resources', component: AdminResources, title: 'Manage Resources' },
      { path: 'messages', component: AdminMessages, title: 'Contact Messages' },
      { path: 'enquiries', component: AdminEnquiries, title: 'Registration Enquiries' },
      { path: 'discounts', component: AdminDiscounts, title: 'Discount Offers' },
      { path: 'courses', component: AdminCourses, title: 'Manage Courses' },
      { path: 'blog', component: AdminBlog, title: 'Manage Blog' },
      { path: 'featured', component: AdminFeatured, title: 'Manage Featured' },
      { path: 'settings', component: AdminSettings, title: 'Site Settings' }
    ]
  },
  {
    path: 'about',
    loadComponent: () => import('./features/about/about').then(m => m.About),
    title: 'About'
  },
  {
    path: 'courses',
    loadComponent: () => import('./features/courses/courses').then(m => m.Courses),
    title: 'Courses'
  },
  {
    path: 'workshops',
    loadComponent: () => import('./features/workshops/workshops').then(m => m.Workshops),
    title: 'Workshops'
  },
  {
    path: 'workshops/:id',
    loadComponent: () =>
      import('./features/workshops/workshop-detail/workshop-detail').then(m => m.WorkshopDetail),
    title: 'Workshop'
  },
  {
    path: 'resources',
    loadComponent: () => import('./features/resources/resources').then(m => m.Resources),
    title: 'Resources'
  },
  {
    path: 'testimonials',
    loadComponent: () => import('./features/testimonials/testimonials').then(m => m.Testimonials),
    title: 'Testimonials'
  },
  {
    path: 'contact',
    loadComponent: () => import('./features/contact/contact').then(m => m.Contact),
    title: 'Contact'
  },
  {
    path: 'checkout/offer',
    loadComponent: () => import('./features/checkout/offer-checkout').then(m => m.OfferCheckout),
    title: 'Offer checkout'
  },
  {
    path: 'checkout/event',
    loadComponent: () => import('./features/checkout/event-checkout').then(m => m.EventCheckout),
    title: 'Event checkout'
  },
  {
    path: 'blog',
    loadComponent: () => import('./features/blog/blog').then(m => m.Blog),
    title: 'Blog'
  },
  {
    path: 'blog/:slug',
    loadComponent: () =>
      import('./features/blog/blog-post/blog-post').then(m => m.BlogPostPage)
  },
  {
    path: 'privacy',
    loadComponent: () => import('./features/privacy/privacy').then(m => m.Privacy),
    title: 'Privacy Policy'
  },
  {
    path: 'terms',
    loadComponent: () => import('./features/terms/terms').then(m => m.Terms),
    title: 'Terms of Service'
  },
  { path: '**', redirectTo: '' }
];