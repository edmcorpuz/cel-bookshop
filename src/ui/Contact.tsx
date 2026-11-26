import { CONTACT } from '../config'

/** Ways to reach Dan: email, LinkedIn, or the DBMG contact form. */
export function Contact() {
  return (
    <section id="panel-contact" className="panel" aria-labelledby="contact-title">
      <p className="panel-label">{CONTACT.company}</p>
      <h2 id="contact-title" className="panel-title">
        Talk to Dan
      </h2>
      <p className="panel-note">
        {CONTACT.name} has spent 40+ years in printed circuit boards and recruits for PCB, PCBA and EMS manufacturers. Ask about a role, a hire, or the LEGO.
      </p>
      <div className="contact-actions">
        <a className="btn btn-gold" href={`mailto:${CONTACT.email}?subject=${encodeURIComponent("Hello from Dan's Book Nook")}`}>
          Email Dan
        </a>
        <a className="btn" href={CONTACT.linkedin} target="_blank" rel="noopener noreferrer">
          LinkedIn
        </a>
        <a className="btn" href={CONTACT.form} target="_blank" rel="noopener noreferrer">
          Contact form
        </a>
      </div>
      <p className="panel-fine">
        <span className="sr-only">Email address: </span>
        {CONTACT.email}
      </p>
    </section>
  )
}
