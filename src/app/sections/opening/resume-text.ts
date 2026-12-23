import { Component } from '@angular/core';
import { certifications, contacts, education, profile, projects, skillGroups } from '../../core/portfolio.content';

/** The same resume as plain, selectable text: for screen readers, small screens and copy-paste. */
@Component({
  selector: 'app-resume-text',
  template: `
    <p class="display name">{{ profile.name }}</p>
    <p class="strong">{{ profile.role }}</p>
    <p class="lead">{{ profile.intro }}</p>
    <ul class="reach">@for (c of contacts; track c.label) { <li><a [href]="c.href">{{ c.text }}</a></li> }</ul>
    @if (education.length) { <h3>Education</h3> }
    @for (e of education; track $index) {
      @if (e.degree) { <p class="strong">{{ e.degree }}</p> } @if (e.college) { <p>{{ e.college }}</p> } @if (e.school) { <p>{{ e.school }}</p> } @if (e.years) { <p>{{ e.years }}</p> } @if (e.cgpa) { <p>CGPA {{ e.cgpa }}</p> }
    }
    <h3>Technical skills</h3>
    <dl>@for (c of skillGroups; track c.name) { <dt>{{ c.name }}</dt><dd>{{ c.skills.join(', ') }}</dd> }</dl>
    <h3>Projects</h3>
    @for (p of projects; track p.title) { <p class="strong">{{ p.title }}</p><p class="soft">{{ p.stack.join(', ') }}</p><ul>@for (t of p.points; track t) { <li>{{ t }}</li> }</ul> }
    <h3>Certifications</h3>
    <ul>@for (c of certifications; track c.title) { <li>{{ c.title }}@if (c.from) {, {{ c.from }}}</li> }</ul>
  `,
  styles: `
    :host { display: block; color: var(--press); }
    .name { font-size: clamp(2.4rem, 8vw, 4.4rem); --w: 76; margin-bottom: 1rem; }
    .lead { font-size: var(--s-1); line-height: 1.4; }
    h3 { font: 780 var(--s-2)/1 var(--display); font-variation-settings: 'wdth' 88; margin: 2.4rem 0 0.8rem; padding-top: 0.9rem; border-top: 3px solid; }
    .strong { font-weight: 680; margin-top: 0.9rem; }
    .soft { color: #46506b; } ul { list-style: disc; padding-left: 1.2rem; } li { margin-top: 0.35rem; } .reach { list-style: none; padding: 0; margin-top: 1rem; }
    dl { display: grid; grid-template-columns: minmax(7rem, 1fr) 3fr; gap: 0.5rem 1rem; } dt { font-weight: 680; } dd { margin: 0; }
  `,
})
export class ResumeText {
  protected readonly profile = profile; protected readonly education = education;
  protected readonly projects = projects; protected readonly certifications = certifications; protected readonly skillGroups = skillGroups; protected readonly contacts = contacts;
}
