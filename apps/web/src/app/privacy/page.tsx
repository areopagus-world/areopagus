import type { Metadata } from "next";
import { LOGIN_TOKEN_MINUTES, SESSION_DAYS } from "@/identity/tokens";
import { HOST, publisher } from "@/legal/details";
import { Language, Links, Part, Updated } from "../legal/text";
import { Screen } from "../ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Données personnelles · Areopagus" };

export default function Privacy() {
  const p = publisher();
  const mail = <a href={p.contactHref}>{p.contactLabel}</a>;
  const who = p.address ? `${p.name}, ${p.address}` : p.name;
  return (
    <Screen title="Données personnelles">
      <Updated label="Mise à jour :" />
      <p>
        Areopagus est en version bêta. Cette page dit ce que le site enregistre, pourquoi, et
        comment le faire effacer. Responsable du traitement : {who}, {mail}.
      </p>
      <Part title="Ce que le site enregistre">
        <ul>
          <li>
            Votre adresse e-mail, pour vous connecter. Elle n’est jamais affichée sur votre page.
          </li>
          <li>
            Ce que vous écrivez dans votre capsule : adresse de la page, nom, une ligne sur vous,
            lieu, savoir-faire, présentation, ainsi que l’apparence choisie pour la page. Ces
            informations sont publiques dès que vous les enregistrez.
          </li>
          <li>
            Votre portrait, si vous en ajoutez un. Le fichier envoyé n’est pas conservé : le site en
            tire une petite image carrée, sans les données cachées du fichier (lieu, appareil,
            date). Cette image est publique.
          </li>
          <li>
            Les capsules que vous suivez. Cette information n’est visible que de vous et de la
            personne suivie. Quand deux personnes se suivent l’une l’autre, leurs deux pages le
            montrent. Le site ne compte pas les abonnés et n’affiche aucun nombre.
          </li>
          <li>
            Les mots que vous écrivez sur le mur d’une capsule, et ceux que d’autres écrivent sur le
            vôtre. Ils sont publics. Vous pouvez retirer les vôtres, et tout mot de votre mur. Quand
            quelqu’un écrit sur votre mur, un seul e-mail vous prévient, tant que vous n’avez pas
            rouvert le mur ; vous pouvez couper ces e-mails.
          </li>
          <li>
            Votre intention : une ligne et un jour, publics, avec le lieu de votre capsule. Les
            capsules qui s’y joignent sont montrées à côté d’elle, et vous êtes montré à côté de
            celles que vous rejoignez. Une intention ne se réécrit pas ; vous pouvez la clore ou la
            retirer.
          </li>
          <li>
            Si vous ajoutez une clé d’accès (passkey) : sa clé publique. L’empreinte ou le visage ne
            quittent jamais votre appareil.
          </li>
          <li>
            Pour la sécurité : une empreinte chiffrée de votre adresse IP lors d’une demande de lien
            de connexion, et les journaux techniques de l’hébergeur.
          </li>
          <li>
            Votre chronologie : les événements que vous ajoutez, publics ou visibles de vous seul
            selon votre choix. Les communautés que vous fondez ou rejoignez : publiques, avec votre
            rôle.
          </li>
          <li>
            Vos questions et réponses : publiques, avec le nom de votre capsule. Quand quelqu’un
            vous pose une question ou répond à la vôtre, un e-mail vous prévient. Vous pouvez couper
            ces e-mails sur votre page.
          </li>
          <li>
            Vos instantanés d’un lieu : la position que vous donnez à chaque niveau d’un lieu. Ils
            ne sont jamais affichés avec votre nom ni un par un : le site montre seulement un
            résumé, à partir de 10 personnes. Vous seul voyez vos propres instantanés.
          </li>
          <li>
            Votre spirale : le niveau que vous donnez à vos entrées et les noms que vous donnez aux
            niveaux. Vous seul la voyez, sauf si vous choisissez de la montrer dans votre capsule.
            Le site ne déduit aucun niveau de vous et ne compare pas les spirales.
          </li>
          <li>
            Si vous signalez un contenu : votre message, une empreinte chiffrée de votre adresse IP
            et, si vous la donnez, votre adresse e-mail pour la réponse.
          </li>
        </ul>
        <p>
          N’écrivez dans votre capsule rien que vous ne voulez pas rendre public, en particulier sur
          votre santé, vos convictions ou votre vie privée.
        </p>
      </Part>
      <Part title="Pourquoi et sur quelle base">
        <p>
          Créer votre compte et afficher votre capsule : exécution du service que vous demandez
          (article 6.1.b du RGPD). Limiter les abus et protéger les comptes : intérêt légitime
          (article 6.1.f). Il n’y a ni publicité, ni mesure d’audience, ni revente de données.
        </p>
      </Part>
      <Part title="Cookies">
        <p>
          Deux cookies strictement nécessaires : un cookie de session après connexion (
          {SESSION_DAYS} jours) et un cookie de quelques minutes pendant l’utilisation d’une clé
          d’accès. Aucun cookie de suivi, donc aucune bannière.
        </p>
      </Part>
      <Part title="Qui traite les données">
        <ul>
          <li>
            {HOST.name} (Nantes, France) : hébergement de l’application et de la base de données.
          </li>
          <li>Scaleway SAS (Paris, France) : envoi des e-mails de connexion.</li>
          <li>OVH SAS (Roubaix, France) : nom de domaine.</li>
          <li>
            BunnyWay d.o.o. (Slovénie) : les polices sont chargées depuis fonts.bunny.net, qui
            reçoit votre adresse IP le temps de la requête.
          </li>
        </ul>
        <p>Les données sont hébergées dans l’Union européenne.</p>
      </Part>
      <Part title="Durées de conservation">
        <p>
          Lien de connexion : valable {LOGIN_TOKEN_MINUTES} minutes, effacé au bout d’un jour.
          Session : {SESSION_DAYS} jours. Compte, capsule et instantanés : jusqu’à votre demande de
          suppression.
        </p>
      </Part>
      <Part title="Vos droits">
        <p>
          Vous pouvez demander l’accès à vos données, leur rectification, leur effacement, leur
          portabilité, ou vous opposer à un traitement, en écrivant à {mail}. Réponse sous un mois.
          Depuis votre page, vous pouvez aussi télécharger toutes vos données en un fichier et
          supprimer votre compte. La suppression est immédiate ; les copies de sauvegarde chiffrées,
          gardées 30 jours au plus, s’effacent ensuite. Vous pouvez enfin saisir la CNIL :{" "}
          <a href="https://www.cnil.fr/fr/plaintes">cnil.fr/fr/plaintes</a>.
        </p>
      </Part>
      <Part title="Âge">
        <p>Le site s’adresse aux personnes de 15 ans et plus.</p>
      </Part>

      <Language lang="en">
        <h2 style={{ fontSize: 28, margin: "24px 0 0" }}>Privacy</h2>
        <Updated label="Updated:" />
        <p>
          Areopagus is in beta. This page says what the site stores, why, and how to have it erased.
          Controller: {who}, {mail}.
        </p>
        <Part title="What the site stores">
          <ul>
            <li>Your e-mail address, to sign you in. It is never shown on your page.</li>
            <li>
              What you write in your capsule: page address, name, a line about you, place, skills,
              description, and the look you pick for the page. It is public as soon as you save it.
            </li>
            <li>
              Your portrait, if you add one. The file you send is not kept: the site makes a small
              square picture from it, without the hidden data of the file (place, camera, date).
              That picture is public.
            </li>
            <li>
              The capsules you follow. Only you and the person you follow see it. When two people
              follow each other, both pages show it. The site does not count followers and shows no
              numbers.
            </li>
            <li>
              The notes you write on the wall of a capsule, and those others write on yours. They
              are public. You can remove your own notes, and any note on your wall. When someone
              writes on your wall, one e-mail tells you, and no more until you open the wall again;
              you can turn these e-mails off.
            </li>
            <li>
              Your intent: one line and a day, public, with the place of your capsule. Capsules that
              stand with it are shown next to it, and you are shown next to those you stand with. An
              intent is not rewritten; you can close it or remove it.
            </li>
            <li>
              If you add a passkey: its public key. Your fingerprint or face never leave your
              device.
            </li>
            <li>
              For security: a hashed form of your IP address when a sign-in link is requested, and
              the technical logs of the hosting company.
            </li>
            <li>
              Your chronology: the events you add, public or seen by you alone, as you choose. The
              communities you found or join: public, with your role.
            </li>
            <li>
              Your questions and answers: public, with the name of your capsule. When someone asks
              you a question or answers yours, an e-mail tells you. You can turn these e-mails off
              on your page.
            </li>
            <li>
              Your snapshots of a place: the position you give each level of a place. They are never
              shown with your name or one by one: the site shows only a summary, from 10 people on.
              Only you see your own snapshots.
            </li>
            <li>
              Your spiral: the level you give your entries and the names you give the levels. Only
              you see it, unless you choose to show it on your capsule. The site infers no level
              about you and never compares spirals.
            </li>
            <li>
              If you report content: your message, a hashed form of your IP address and, if you give
              it, your e-mail address for the answer.
            </li>
          </ul>
          <p>
            Do not write in your capsule anything you do not want to be public, in particular about
            your health, your beliefs or your private life.
          </p>
        </Part>
        <Part title="Why, and on what legal basis">
          <p>
            Creating your account and showing your capsule: performing the service you ask for (GDPR
            article 6.1.b). Limiting abuse and protecting accounts: legitimate interest (article
            6.1.f). There is no advertising, no audience measurement and no resale of data.
          </p>
        </Part>
        <Part title="Cookies">
          <p>
            Two strictly necessary cookies: a session cookie after sign-in ({SESSION_DAYS} days) and
            a cookie that lives a few minutes while a passkey is used. No tracking cookies, hence no
            banner.
          </p>
        </Part>
        <Part title="Who processes the data">
          <p>
            {HOST.name} (Nantes, France): hosting of the application and database. Scaleway SAS
            (Paris, France): sign-in e-mails. OVH SAS (Roubaix, France): domain name. BunnyWay
            d.o.o. (Slovenia): fonts are loaded from fonts.bunny.net, which receives your IP address
            for the time of the request. Data is hosted in the European Union.
          </p>
        </Part>
        <Part title="How long">
          <p>
            Sign-in link: valid {LOGIN_TOKEN_MINUTES} minutes, erased after one day. Session:{" "}
            {SESSION_DAYS} days. Account, capsule and snapshots: until you ask for deletion.
          </p>
        </Part>
        <Part title="Your rights">
          <p>
            You can ask for access, correction, erasure or portability of your data, or object to a
            processing, by writing to {mail}. Answer within one month. From your page you can also
            download all your data as one file and delete your account. Deletion is immediate; the
            encrypted backups, kept 30 days at most, are erased after that. You can also complain to
            the French authority, the CNIL: <a href="https://www.cnil.fr/en/complaints">cnil.fr</a>.
          </p>
        </Part>
        <Part title="Age">
          <p>The site is meant for people aged 15 and over.</p>
        </Part>
      </Language>
      <Links />
    </Screen>
  );
}
