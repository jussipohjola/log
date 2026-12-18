# Julkaisu: Turso + GitHub + Vercel

Ohjeessa on neljä vaihetta. Ne kestävät yhteensä noin 30–45 minuuttia.

1. **Turso**: luodaan tietokanta ja käyttöavain.
2. **GitHub**: koodi viedään yksityiseen repositorioon.
3. **Vercel**: sovellus julkaistaan GitHubista ja yhdistetään tietokantaan.
4. **Käyttöönotto**: luodaan pääkäyttäjä ja täytetään asetukset.

> **Avaimet ovat salaisuuksia.** Turso-avain antaa täyden pääsyn tietokantaan. Liitä se vain
> Vercelin asetuksiin. Älä lähetä sitä sähköpostilla tai chatissa, äläkä tallenna sitä koodiin.

---

## Vaihe 1: Turso-tietokanta

1. Kirjaudu osoitteessa **https://app.turso.tech**.
2. Valitse **Databases → Create Database**.
   - **Name**: `moottorihuolto`
   - **Location / Group**: valitse **Eurooppa**, esim. Frankfurt tai Irlanti. Kirjaa valintasi
     muistiin, koska Vercelin palvelinalue valitaan samaan paikkaan vaiheessa 3.6.
   - Paina **Create Database**.
3. Avaa juuri luotu tietokanta. Kopioi sivulta tietokannan osoite (**URL**). Se on muotoa
   `libsql://moottorihuolto-<käyttäjätunnus>.turso.io`.
   → Tästä tulee arvo **`TURSO_DATABASE_URL`**.
4. Paina samalla sivulla **Create Token** (tai *Generate Token*).
   - **Expiration**: *Never*
   - **Access**: *Read & Write*
   - Kopioi avain talteen heti, koska sitä ei näytetä uudelleen.
   → Tästä tulee arvo **`TURSO_AUTH_TOKEN`**.

Tauluja ei tarvitse luoda käsin. Sovellus luo ne ja oletustiedot (toimenpidelistat, mittaukset,
asetukset) automaattisesti ensimmäisellä käyttökerralla.

---

## Vaihe 2: Koodi GitHubiin

### 2.1 Luo tyhjä repositorio
1. Kirjaudu osoitteessa **https://github.com** ja valitse oikean yläkulman **+ → New repository**.
2. **Repository name**: `moottorihuolto`
3. Valitse **Private**. Koodissa ei ole salaisuuksia, mutta yksityinen repositorio on turvallisin valinta.
4. Jätä *Add a README*, *.gitignore* ja *license* valitsematta, koska ne ovat jo projektissa.
5. Paina **Create repository**.

### 2.2 Vie koodi: valitse A tai B

**A) GitHub Desktop (helpoin)**
1. Lataa ja asenna **https://desktop.github.com** ja kirjaudu GitHub-tunnuksillasi.
2. Valitse **File → Add Local Repository…** ja valitse kansio `Centodieci Racing/app/log`.
3. Ohjelma ilmoittaa, ettei kansio ole vielä repositorio. Valitse **create a repository**
   ja paina **Create Repository**.
4. Kirjoita vasemmalle alas commit-viestiksi esim. `Ensimmäinen versio` ja paina **Commit to main**.
5. Paina **Publish repository**. Valitse oma käyttäjäsi, jätä **Keep this code private** valituksi
   ja käytä nimeä `moottorihuolto`.
   *Jos GitHub ilmoittaa, että nimi on jo käytössä vaiheen 2.1 repositorion takia, poista
   kyseinen tyhjä repositorio GitHubista (Settings → Delete) tai ohita vaihe 2.1 kokonaan,
   koska Desktop luo repositorion itse.*

**B) Komentorivi**
1. Asenna Applen komentorivityökalut, joihin git sisältyy (ikkunaan vastataan *Asenna*):
   ```bash
   xcode-select --install
   ```
2. Aja projektikansiossa (vaihda `<käyttäjä>` omaksi GitHub-tunnukseksesi):
   ```bash
   cd "$HOME/Documents/Centodieci Racing/app/log"
   git init -b main
   git add .
   git commit -m "Ensimmäinen versio"
   git remote add origin https://github.com/<käyttäjä>/moottorihuolto.git
   git push -u origin main
   ```
   Kun `git push` kysyy salasanaa, se tarkoittaa GitHubin *personal access tokenia*
   (GitHub → Settings → Developer settings → Personal access tokens), ei tilisi salasanaa.
   Tämän takia vaihtoehto A on yleensä helpompi.

Tarkista lopuksi GitHubista, että repositoriossa näkyvät kansiot `src`, `public` ja tiedosto
`package.json`. Kansioiden `data` ja `node_modules` ei pidä näkyä, koska `.gitignore` jättää ne pois.

---

## Vaihe 3: Vercel

### 3.1 Tuo projekti
1. Kirjaudu osoitteessa **https://vercel.com** ja valitse **Add New… → Project**.
2. Kohdassa **Import Git Repository** valitse `moottorihuolto` ja paina **Import**.
   *Jos repositorio ei näy, paina **Adjust GitHub App Permissions** ja anna Vercelille
   pääsy tähän repositorioon.*
3. **Framework Preset**: *Next.js* tunnistuu automaattisesti. Jätä *Build and Output Settings* ja
   *Root Directory* oletusarvoihin.

### 3.2 Ympäristömuuttujat (ennen ensimmäistä julkaisua)
Avaa samalla sivulla **Environment Variables** ja lisää:

| Key | Value |
|---|---|
| `TURSO_DATABASE_URL` | vaiheen 1.3 osoite (`libsql://…`) |
| `TURSO_AUTH_TOKEN` | vaiheen 1.4 avain |

### 3.3 Julkaise
Paina **Deploy**. Käännös kestää noin minuutin. Kun se on valmis, saat osoitteen muotoa
`https://moottorihuolto-xxxx.vercel.app`.

### 3.4 Rajaa tietokanta vain tuotantoon
Vercel tekee jokaisesta testihaarasta oman esikatseluversion (*Preview*). Jotta testiversiot
eivät muokkaa oikeaa dataa:
1. Avaa **Project → Settings → Environment Variables**.
2. Muokkaa molempia muuttujia (… → **Edit**) ja jätä valituksi vain **Production**.

### 3.5 Tilaus
Vercelin ilmainen **Hobby**-taso on käyttöehtojen mukaan vain ei-kaupalliseen käyttöön. Yrityksen
huoltojärjestelmää varten tiimi kannattaa vaihtaa **Pro**-tasolle (**Settings → Billing**).

### 3.6 Palvelinalue lähelle tietokantaa
Sovellus on nopeampi, kun Vercelin funktiot ajetaan samassa paikassa kuin Turso-tietokanta.
1. Valitse **Project → Settings → Functions → Function Region**.
2. Valitse sama alue kuin vaiheessa 1.2, esim. *Frankfurt (fra1)* tai *Dublin (dub1)*.
3. Tallenna ja julkaise uudelleen: **Deployments** → uusimman julkaisun **…** → **Redeploy**.

### 3.7 Oma osoite (valinnainen)
1. Valitse **Project → Settings → Domains** ja lisää osoite, esim. `huolto.<oma-verkkotunnus>.fi`.
2. Vercel näyttää DNS-tietueen, tavallisesti *CNAME*-tietueen arvolla `cname.vercel-dns.com`. Lisää se
   verkkotunnuksesi DNS-asetuksiin. HTTPS-varmenne tulee automaattisesti.

---

## Vaihe 4: Käyttöönotto

1. Avaa sovelluksen osoite ja **luo pääkäyttäjä heti**. Ensimmäinen kävijä saa
   pääkäyttäjän oikeudet, joten älä jaa osoitetta ennen tätä.
2. Täytä **Asetukset → Yrityksen tiedot**: Y-tunnus, osoite, IBAN ja BIC. Tarkista myös
   tuntihinta, ALV ja maksuaika, koska ne tulostuvat laskuille.
3. Tarkista huoltovälit (oletuksena yläpää 10 h ja täyshuolto 25 h).
4. Lisää mekaanikot kohdassa **Asetukset → Käyttäjät**.
5. Lisää yleisimmät varaosat ja hinnat kohdassa **Varaosat**.
6. Puhelimessa: avaa osoite selaimessa ja valitse *Lisää Koti-valikkoon*. Sovellus aukeaa
   jatkossa kuin tavallinen sovellus.

---

## Päivitykset

Kun muutokset viedään GitHubin `main`-haaraan (Desktop: *Commit* + *Push origin*), Vercel
julkaisee uuden version automaattisesti noin minuutissa. Data säilyy Tursossa.

## Varmuuskopiot

Turso ottaa tietokannasta automaattisia varmuuskopioita, joista voi palauttaa tietyn ajankohdan
tilan. Palautusikkunan pituus riippuu Turson tilauksesta. Lisäksi voit ottaa omaan koneeseen
kopion Turso-komentorivityökalulla:

```bash
turso db shell moottorihuolto .dump > varmuuskopio-$(date +%F).sql
```

## Paikallinen kehitys

Ilman ympäristömuuttujia sovellus käyttää paikallista tiedostoa `data/moottorihuolto.db`:

```bash
npm install
npm run dev
```

## Vianetsintä

| Oire | Syy ja korjaus |
|---|---|
| Sivu näyttää virheen heti julkaisun jälkeen | Tarkista, että `TURSO_DATABASE_URL` ja `TURSO_AUTH_TOKEN` on asetettu **Production**-ympäristöön, ja tee *Redeploy*. Lokit löytyvät kohdasta **Deployments → julkaisu → Logs**. |
| `401` / `Unauthorized` lokissa | Turso-avain on väärä tai vanhentunut. Luo uusi avain (vaihe 1.4), päivitä se Verceliin ja tee *Redeploy*. |
| Sivut ovat hitaita | Vercelin palvelinalue on kaukana tietokannasta. Katso vaihe 3.6. |
| Kirjautuminen ei pysy voimassa | Käytä `https://`-osoitetta. Kirjautumisevästeet toimivat tuotannossa vain HTTPS:n kautta. |
