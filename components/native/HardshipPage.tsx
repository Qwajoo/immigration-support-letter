import content from '@/content/new-page.json';
import { uiStringsFor } from '@/lib/ui-strings';
import { DECLARATION_INSIDE_US, DECLARATION_OUTSIDE_US } from '@/lib/letter-engine';
import { SiteShell } from '@/components/site/SiteShell';
import { LetterBuilderTool } from './LetterBuilderTool';

function Guide({title,children}:{title:string;children:React.ReactNode}) {
  return <section className="ss-section content-section"><div className="page-container">
    <h2>{title}</h2><div className="section-body">{children}</div>
  </div></section>;
}

function Comparison({headings,rows}:{headings:string[];rows:string[][]}) {
  return <div className="ss-scroll"><table className="data-table">
    <thead><tr>{headings.map(h=><th key={h} scope="col">{h}</th>)}</tr></thead>
    <tbody>{rows.map(([label,...cells])=><tr key={label}><th scope="row">{label}</th>{cells.map(c=><td key={c}>{c}</td>)}</tr>)}</tbody>
  </table></div>;
}

export function HardshipPage() {
  return <SiteShell currentPath="/new-page/">
    <div className="tool-hero">
      <h1 className="tool-h1">{content.h1}</h1>
      <p className="hero-tool-hint">{content.hint}</p>
      <LetterBuilderTool strings={uiStringsFor('en')} preset="hardship" />
    </div>
    <Guide title="What Makes Hardship Specific and Credible">
      <p>Start with the last time you had to fill in for the applicant. What did you have to cancel, who still needed help, and how did the day end? In the extreme hardship letter sample above, the most revealing detail is a supervisor’s answer to a request for a different shift. It explains why a brother who wants to help cannot take over every week.</p>
      <p>Before writing a letter of extreme hardship for immigration, ask which person’s hardship matters for this application. For U.S. waivers that require extreme hardship, the qualifying relationship depends on the waiver. The person writing the letter and the qualifying relative can be different people. Check the filing instructions or ask a qualified immigration attorney if you are unsure whose circumstances to address.</p>
      <h3>Follow one task from start to finish</h3>
      <p>Pick a task you know well. Write one sentence for each question you can answer. Read across the row that fits your experience, then put your answers in the facts box in your own words.</p>
      <Comparison headings={['Routine','What happens now?','What breaks down?','What could replace it?']} rows={[
        ['Child care','Who meets the school bus, and when does the other parent get home?','Which part of the afternoon would be uncovered on a workday?','What did the school say when you asked about an extended day?'],
        ['Household bills','Which expense have you seen the applicant pay regularly?','After other income, what bill would the relative have trouble paying first?','How long could savings cover the gap, based on records you have seen?'],
        ['Daily care','Which tasks require another person in the room?','What happened the last time that person was delayed?','Could a visiting aide cover that time of day? Who checked availability?']
      ]}/>
      <h3>Separate two possible futures</h3>
      <p><strong>Separation.</strong> Imagine the relative stays in the United States while the applicant lives abroad. Start on the first ordinary weekday apart. A parent might still be able to help with homework over a call but could no longer collect a child from school. Describe what the remaining parent would have to change at work to make that pickup.</p>
      <p><strong>Relocation.</strong> If the relative would move with the applicant, start with a specific destination. A care arrangement might continue there while access to an established treatment team changes. Explain who contacted a new provider, what language the office uses and whether the office confirmed an intake date. Do not assume a whole country lacks a service because one office has a waiting list.</p>
      <p>Label each possibility if you discuss both. The <a href="https://www.uscis.gov/policy-manual/volume-9-part-b-chapter-4">USCIS guidance on extreme hardship scenarios</a> explains how a relative’s stated intentions affect the analysis. A witness can describe practical obstacles without choosing a course of action for the family.</p>
      <h3>Show how difficulties interact</h3>
      <p>A change in work hours can solve a care problem and create a rent problem. If you helped compare schedules, explain which shift would allow pickup and whether that shift offers fewer hours. Count only the hours actually lost. If changing shifts would also eliminate a child care bill, include that saving. The reader can then understand the remaining burden without guessing which costs overlap.</p>
    </Guide>
    <Guide title="Worked Letter Example and Paragraph Breakdown">
      <p>This fictional immigration hardship letter sample shows how Daniel might write directly to the officer. It uses the clinic visit in the builder. The wording below is a personal version, so the formatted opening and closing in the preview will differ.</p>
      <figure className="ss-section">
        <figcaption><strong>April 15, 2025 · U.S. Citizenship and Immigration Services</strong></figcaption>
        <div className="section-body">
          <p>Re: Maria Elena Lopez — care for her wife, Ana</p>
          <p>Dear Immigration Officer,</p>
          <p>My name is Daniel Reyes. I have known Maria, my sister Ana’s wife, for 18 years. I am writing because I have tried to take Maria’s place on a clinic morning and know what I can and cannot do for Ana.</p>
          <p>Since March I have met them at the clinic on Tuesdays before work. I usually see them arrive together. Maria helps Ana get out of the car and walks beside her all the way to the reception desk.</p>
          <p>On April 8 Maria was sick, so I drove Ana myself. That morning I got to work late. My supervisor let me stay later that night to finish my hours. I asked if I could do that every Tuesday and my supervisor said no.</p>
          <p>Ana and I looked at the bus schedule together. The earliest bus from her street would get her there too late to check in. If Maria has to leave and Ana remains here, I could still drive her once in a while. I am concerned that Ana would miss visits while looking for a regular ride.</p>
          <p>Please consider what losing Maria’s help would mean for my sister’s ability to continue treatment.</p>
          <p>Sincerely,<br/>Daniel Reyes</p>
        </div>
      </figure>
      <Comparison headings={['Paragraph','What to keep when you rewrite it']} rows={[
        ['Opening','Explain why you were present. If you know the family through a shared activity, name it rather than implying you live together.'],
        ['Routine','Choose verbs another observer could confirm. Helping someone walk describes support without offering a medical opinion.'],
        ['Exception','Include the inconvenient detail. The employer did accommodate a late arrival once. Leaving that out would make the account less accurate.'],
        ['Likely impact','Distinguish a schedule you checked from an appointment you fear someone might miss. A future risk belongs in conditional language.'],
        ['Request','Ask the reader to consider the effect you described. Leave decisions about eligibility to the person deciding the case.']
      ]}/>
      <p><a href="#tool">Return to the editable sample</a> and replace the first line with the reason you were there. Keep related sentences on one line for a single incident. Start a new line for a separate event. Use <strong>Load filled sample</strong> to restore the fictional entries; this replaces your current fields. Use Undo immediately if you meant to keep your edits.</p>
    </Guide>
    <Guide title="Who Should Write and Sign the Letter">
      <p>Choose the witness by asking who could answer a follow-up question about the hardest part of the week. A close friend who shares school pickups may know more about that routine than a parent living in another state. A relative overseas may be the best source for what housing is actually available there.</p>
      <Comparison headings={['Writer','Useful firsthand detail','Leave to someone else']} rows={[
        ['Affected spouse','How a night shift fits around the applicant’s morning care duties.','A clinician’s explanation of the risks of interrupted care.'],
        ['Neighbor or friend','The days you already provide rides and when your own route changes.','The family’s ability to hire a driver unless you know their budget.'],
        ['Relative at the destination','Who occupies the proposed home and which rooms are accessible.','What the family intends to do unless they have told you directly.']
      ]}/>
      <p>If several people contribute, have each write separately before comparing dates. Two people can remember the same afternoon from different places. A teacher may remember who collected the child; a grandparent may remember the phone call asking for help. Each person should sign only their own account.</p>
      <p>When someone helps put your words into English, ask them to read the finished text back in a language you understand. Pay attention to words like “always,” “sometimes” and “unable.” A change in frequency or ability can change the meaning of an entire statement. Follow the receiving agency’s instructions for translations and certifications.</p>
    </Guide>
    <Guide title="28 U.S.C. § 1746 Declaration and Evidence Checklist">
      <p>Where federal law permits an unsworn declaration under <a href="https://www.govinfo.gov/link/uscode/28/1746">28 U.S.C. § 1746</a>, the writer signs and dates a statement under penalty of perjury. The statute has exceptions, including depositions and certain oaths. Check the instructions for the particular document before relying on this form.</p>
      <p>For a U.S. destination, open <strong>More options</strong> and choose where you will physically sign. A writer visiting another country uses the overseas setting even if the recipient and the writer’s permanent address are in the United States. These are the builder’s declaration sentences, before the date and signature:</p>
      <Comparison headings={['Signing location','Declaration']} rows={[
        ['Within the United States · § 1746(2)',DECLARATION_INSIDE_US],
        ['Outside the United States · § 1746(1)',DECLARATION_OUTSIDE_US]
      ]}/>
      <h3>Match each supporting record to a sentence</h3>
      <p>Read the record as if you had never met the family. An appointment reminder shows a scheduled time, not attendance. A pay stub may show fewer hours without explaining why. If the connection depends on a conversation, name the participants and say what you heard. Do not describe a document as attached unless it will actually accompany the letter.</p>
      <fieldset className="section-body"><legend>Before signing, check each item that applies</legend>
        {[
          'I replaced the fictional names, relationship, duration and incidents and checked the spelling against the application.',
          'I confirmed the recipient, case reference and contact information in More options. I removed any unused example details.',
          'I checked dates against original records and identified estimates as approximate. I explained any change in the routine since the incident.',
          'I have permission to share sensitive information. I checked which pages are required before removing unrelated private details.',
          'I reviewed the complete final document, including the closing and every page beyond the partial preview, before confirming it is true.',
          'I set the letter date to the actual signing date. If a notary is required, I will follow the notary’s instructions about when to sign.',
          'I will sign in the required format, keep a copy of the signed version and give the correct version to the person assembling the filing.'
        ].map(item=><label className="check-row" key={item}><input type="checkbox"/><span>{item}</span></label>)}
      </fieldset>
      <p>The checklist is for your review only. Checking a box does not sign the letter, notarize it or send anything to an agency.</p>
    </Guide>
    <Guide title="Common Drafting Mistakes to Fix">
      <p>Read your draft aloud and pause whenever you hear a conclusion that a stranger would have to take on trust. Try the edits below only if the underlying event actually happened.</p>
      <Comparison headings={['Instead of','Explain what you know']} rows={[
        ['“They have nobody.”','“Their aunt can stay until noon. I take over at three. We are still looking for someone for the hours in between.”'],
        ['“He is depressed.”','“He used to attend our Saturday lunches. Since the move he has declined each invitation I have made.”'],
        ['“She will lose her job.”','“I was present when the manager said the early shift was full. I do not know whether another opening is expected.”'],
        ['“The move is impossible.”','“I measured the entrance to my apartment for my father. There are steps from the street and no other entrance.”']
      ]}/>
      <p>Finally, circle every “he,” “she” or “they” that could refer to more than one person. Replace it with a name wherever the reader could confuse who provides help with who needs it. This matters especially when several generations share a household or a child and parent have the same name.</p>
    </Guide>
    <Guide title="Related Immigration Letter">
      <p>If your main purpose is to describe family ties and shared history, use the <a href="/#tool">family support letter builder</a>. If you are documenting a specific hardship instead, <a href="#tool">continue your extreme hardship letter</a> here.</p>
    </Guide>
  </SiteShell>;
}
