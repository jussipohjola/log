# Moottorihuolto

Kartingmoottoreiden (IAME X30) huoltokirjanpito: asiakkaat, moottorit, huoltokerrat, toimenpiteet,
mittaukset, varaosalaskutus sekä PDF-huoltoraportit ja -laskut.

## Ominaisuudet

- **Moottorit**: sarjanumero, malli, sinetti ja omistaja. Moottorin sivulla näkyvät huoltohistoria,
  mittaushistoria ja huoltovälimittarit (yläpää / täyshuolto), joiden välit asetetaan Asetuksissa.
- **Huoltokerta**: tila (vastaanotettu → työn alla → odottaa osia → valmis → luovutettu), ajotunnit,
  mekaanikko, asiakkaan toive, havainnot, suositukset ja uusi sinetti.
- **Toimenpiteet** valitaan valintaruuduista. X30-pohjainen lista on valmiina, ja sitä voi muokata Asetuksissa.
- **Mittaukset** (sylinteri, mäntä, squish jne.) tallennetaan numeroina, joten kulumista voi seurata.
- **Varaosat**: hinnasto ja varastosaldo. Huollolle lisätty osa vähentää saldoa, ja rivin poisto palauttaa sen.
- **Laskutus**: työ-, varaosa- ja muut rivit, alennus ja ALV-erittely. *Muodosta lasku* antaa
  juoksevan laskunumeron, eräpäivän ja suomalaisen viitenumeron sekä lukitsee rivit.
  Lisäksi voi merkitä laskun maksetuksi.
- **PDF:t**: huoltoraportti (osat ilman hintoja), raportti hinnoin ja lasku.
- **Käyttäjät**: pääkäyttäjä ja mekaanikot. Vain pääkäyttäjä voi muuttaa asetuksia ja poistaa tietoja.
- Toimii puhelimella, tabletilla ja tietokoneella, ja sen voi lisätä puhelimen kotinäytölle.

## Tekniikka

Next.js 16 + React 19 + TypeScript. Tietokanta on SQLite-yhteensopiva: tuotannossa **Turso**
(ympäristömuuttujat `TURSO_DATABASE_URL` ja `TURSO_AUTH_TOKEN`), paikallisesti tiedosto `data/moottorihuolto.db`. PDF:t tehdään
`@react-pdf/renderer`-kirjastolla. Node.js 22.13 tai uudempi riittää.

## Julkaisu

Julkaisu Verceliin ja Tursoon: katso **[JULKAISU.md](JULKAISU.md)**. Vaihtoehtoinen oma palvelin
Dockerilla: [deploy/ASENNUS.md](deploy/ASENNUS.md).

## Käynnistys kehityskoneella

```bash
npm install
npm run dev
```

Avaa http://localhost:3000. Ensimmäisellä kerralla sovellus pyytää luomaan pääkäyttäjän. Muut
käyttäjät lisätään kohdasta **Asetukset → Käyttäjät**. Täytä samassa yhteydessä yrityksen tiedot
(Y-tunnus, IBAN, tuntihinta), sillä ne tulostuvat laskuille.

## Tuotantokäyttö

```bash
npm run build
npm start            # oletusportti 3000, vaihda: PORT=8080 npm start
```

Vaihtoehtoja:

1. **Korjaamon oma kone tai minitietokone** lähiverkossa. Puhelimet ja tabletit käyttävät
   osoitetta `http://<koneen-ip>:3000`. Ilman HTTPS:ää käynnistä komennolla
   `INSECURE_COOKIES=1 npm start`, muuten kirjautuminen ei pysy voimassa.
2. **Pilvipalvelin** (esim. pieni VPS), jonka edessä on HTTPS-välityspalvelin (esim. Caddy).
   Sovellusta voi silloin käyttää myös varikolta.

Tarkka asennusohje pilvipalvelimelle: [deploy/ASENNUS.md](deploy/ASENNUS.md).

Tietokannan sijainnin voi vaihtaa ympäristömuuttujalla `DATABASE_PATH`.

## Varmuuskopiointi

Koko data on yhdessä tiedostossa `data/moottorihuolto.db` (sekä sen rinnalla mahdolliset
`-wal`- ja `-shm`-tiedostot). Kopioi ne säännöllisesti talteen, mieluiten sovelluksen ollessa
pysäytettynä, tai käytä SQLiten `.backup`-komentoa.

## Kansiorakenne

```
src/lib/db.ts         tietokannan rakenne ja oletuspohjat (toimenpiteet, mittaukset, asetukset)
src/lib/domain.ts     vakiot, rahalaskenta, ALV, viitenumero
src/lib/queries.ts    tietokantahaut
src/lib/actions.ts    lomakkeiden palvelintoiminnot
src/lib/pdf.tsx       huoltoraportti ja lasku
src/app/(app)/…       sivut
src/app/api/…         PDF-reitit
```
