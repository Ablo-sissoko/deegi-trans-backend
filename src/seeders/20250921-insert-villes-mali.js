'use strict';

const mali = {
    "regions": [
      {
        "nom": "Kayes",
        "cercles": [
          {
            "nom": "Kayes",
            "communes": ["Kayes", "Koniakary", "Koussané", "Sadiola", "Samé", "Ségala", "Djélébabé", "Colimbiné", "Bangassi", "Diamou", "Fégui", "Kéméné Tambo", "Kita", "Kotouba", "Koulou", "Kourouma", "Marena", "Maréna", "Séféto", "Séféto Nord", "Séféto Ouest", "Séféto Est"]
          },
          {
            "nom": "Kita",
            "communes": ["Kita", "Badia", "Gadougou", "Guémoukoura", "Kassaro", "Kita Nord", "Kita Sud", "Kobri", "Kofeba", "Kouroukoto", "Makano", "Namala Guimba", "Niantanso", "Sébékoro", "Sébékoro Nord", "Sébékoro Sud", "Sirakoro", "Toukoto"]
          },
          {
            "nom": "Bafoulabé",
            "communes": ["Bafoulabé", "Bamafélé", "Diakon", "Diallan", "Diokéli", "Gounfan", "Kontéla", "Koundian", "Mahina", "Oussoubidiagna", "Sélinkégny", "Sitakilly", "Toubakoro"]
          },
          {
            "nom": "Diéma",
            "communes": ["Diéma", "Béma", "Bénéna", "Diangounté", "Diangounté Camara", "Diéoura", "Fassoudébé", "Gomitradougou", "Goumbou", "Kaniogo", "Karangana", "Kassama", "Kassaro", "Kévédié", "Kokolondou", "Koulou", "Lakamané", "Lambidou", "Madiga Sacko", "Sagabari", "Séféto", "Séféto Nord", "Séféto Ouest", "Séféto Est", "Toubakoro", "Yélimané"]
          },
          {
            "nom": "Nioro du Sahel",
            "communes": ["Nioro du Sahel", "Baniéré Koré", "Diabigué", "Gadiaba Kadiel", "Goumbou", "Kadiaba Kadiel", "Koréra Koré", "Nioro Tougoumé", "Simby", "Toumboula", "Yéréré", "Youri"]
          },
          {
            "nom": "Yélimané",
            "communes": ["Yélimané", "Dah", "Diondiori", "Guidimé", "Kirane", "Koula", "Soumpou", "Toubakoro", "Tringa", "Trondji", "Yaguine"]
          },
          {
            "nom": "Kéniéba",
            "communes": ["Kéniéba", "Bayé", "Dialafara", "Faléa", "Faraba", "Karan", "Kassama", "Kéméné Tambo", "Kénieba", "Kobri", "Kofeba", "Kokofata", "Kolimbiné", "Kouroukoto", "Sagabari", "Sélinkégny", "Sitakilly", "Toukoto"]
          }
        ]
      },
      {
        "nom": "Koulikoro",
        "cercles": [
          {
            "nom": "Koulikoro",
            "communes": ["Koulikoro", "Baguinéda", "Banamba", "Diboli", "Doumba", "Falan", "Kalabambougou", "Kati", "Kolokani", "Koulikoro", "Médina Coura", "Mountougoula", "N'Gabacoro Droit", "N'Gouraba", "Nossombougou", "Ouolodo", "Sébénikoro", "Sirakoro", "Tienfala", "Toubani"]
          },
          {
            "nom": "Kati",
            "communes": ["Kati", "Baguinéda", "Bancoumana", "Banguetaba", "Béléko", "Borosso", "Dialakoroba", "Dialakorodji", "Diboli", "Djicoroni Para", "Doubabougou", "Kalabambougou", "Kalifabougou", "Kambila", "Kati", "Kérédjikoro", "Kourouba", "Mandé", "Mountougoula", "N'Gouraba", "N'Tjiba", "N'Tjikouna", "N'Tomikorobougou", "Négéla", "Ouélessébougou", "Safo", "Sanankoroba", "Siby", "Sirakoro", "Tienfala", "Toubani", "Yélékébougou"]
          },
          {
            "nom": "Banamba",
            "communes": ["Banamba", "Béléko", "Bénéna", "Borosso", "Diboli", "Dilly", "Djélébabé", "Doubabougou", "Falan", "Kéméné Tambo", "Kokolondou", "Kolokani", "Koulou", "Kourouma", "Madiga Sacko", "Maréna", "N'Gouraba", "N'Gourakoro", "N'Tjiba", "N'Tjikouna", "Négéla", "Sagabari", "Sébékoro", "Sébékoro Nord", "Sébékoro Sud", "Sirakoro", "Toubakoro", "Toubani"]
          },
          {
            "nom": "Nara",
            "communes": ["Nara", "Allahina", "Dabo", "Dilly", "Djélébabé", "Fallou", "Guénéibe", "Kadiaba Kadiel", "Kéméné Tambo", "Kirané", "Kongossaba", "Koulou", "Kourouma", "Nara", "Niamala", "Ouagadou", "Sébékoro", "Toubakoro", "Yélimané"]
          },
          {
            "nom": "Kolokani",
            "communes": ["Kolokani", "Baguinéda", "Bancoumana", "Banguetaba", "Béléko", "Borosso", "Dialakoroba", "Dialakorodji", "Diboli", "Djicoroni Para", "Doubabougou", "Kalabambougou", "Kalifabougou", "Kambila", "Kati", "Kérédjikoro", "Kourouba", "Mandé", "Mountougoula", "N'Gouraba", "N'Tjiba", "N'Tjikouna", "N'Tomikorobougou", "Négéla", "Ouélessébougou", "Safo", "Sanankoroba", "Siby", "Sirakoro", "Tienfala", "Toubani", "Yélékébougou"]
          },
          {
            "nom": "Dioïla",
            "communes": ["Dioïla", "Banguetaba", "Béléko", "Bénkadi", "Borosso", "Diboli", "Djélébabé", "Doubabougou", "Falan", "Kalabambougou", "Kati", "Kéméné Tambo", "Kokolondou", "Kolokani", "Koulou", "Kourouma", "Madiga Sacko", "Maréna", "N'Gouraba", "N'Gourakoro", "N'Tjiba", "N'Tjikouna", "Négéla", "Sagabari", "Sébékoro", "Sébékoro Nord", "Sébékoro Sud", "Sirakoro", "Toubakoro", "Toubani"]
          }
        ]
      },
      {
        "nom": "Sikasso",
        "cercles": [
          {
            "nom": "Sikasso",
            "communes": ["Sikasso", "Benkadi", "Bladié-Tiemala", "Danderesso", "Dogoni", "Fakola", "Finkolo", "Finkolo Ganadougou", "Gongasso", "Kabarasso", "Kafouziela", "Kapala", "Kignan", "Kléla", "Kofan", "Kolokoba", "Koumankou", "Kourouma", "Lobougoula", "Miniko", "Missirikoro", "N'Tjikouna", "Nampalari", "Niena", "Nongo", "Pimperna", "Sanzana", "Sikasso", "Soukou", "Tella", "Tianhana", "Wateni", "Zanfigué", "Zangaradougou"]
          },
          {
            "nom": "Bougouni",
            "communes": ["Bougouni", "Bladié-Tiemala", "Danou", "Débélin", "Dogo", "Domba", "Faradiel", "Faragouaran", "Garalo", "Kéniéro", "Kokolondou", "Kola", "Koumantou", "Kouroulamini", "Meridiela", "Ouroun", "Sido", "Sougoula", "Syen Toula", "Tiemala", "Wola", "Yiridougou", "Zantiebougou"]
          },
          {
            "nom": "Koutiala",
            "communes": ["Koutiala", "Bénéna", "Bla", "Djitamana", "Fagui", "Fakolo", "Gouadji Kao", "Kafouziela", "Kolondieba", "Konina", "Koniokoura", "Konseguela", "Koromo", "Kouentou", "Koulikoro", "Kouniana", "Logouana", "M'Pessoba", "N'Golonianasso", "N'Goutjina", "Nampé", "Niantaga", "N'Tjikouna", "Sincina", "Sinkolo", "Songo", "Songoua", "Tao", "Tienegue", "Woula", "Zangasso"]
          },
          {
            "nom": "Yanfolila",
            "communes": ["Yanfolila", "Baya", "Bolo Fouta", "Bougoula", "Danga", "Djidieni", "Djiguiya", "Gouanan", "Gouandiaka", "Koussané", "Koula", "Mahou", "Missirikoro", "N'Golala", "N'Golonianasso", "Niantaga", "Sankarani", "Sirakoro", "Solenzo", "Soukou", "Tiankadi", "Toula", "Yallankoro", "Zantiebougou"]
          },
          {
            "nom": "Kadiolo",
            "communes": ["Kadiolo", "Béléko", "Bénkadi", "Diou", "Doumanaba", "Fourou", "Kaï", "Kassama", "Kéméné Tambo", "Kolonigue", "Kourouma", "Loulouni", "M'Pessoba", "Mena", "N'Golonianasso", "N'Tjikouna", "Nampé", "Niéna", "Sincina", "Sinkolo", "Tienegue", "Zégoua"]
          },
          {
            "nom": "Kolondiéba",
            "communes": ["Kolondiéba", "Bougoula", "Fakola", "Farako", "Kadiana", "Kébila", "Kéméné Tambo", "Kodiala", "Kolosso", "Koumantou", "Kouroulamini", "Lobougoula", "Mahou", "Mena", "N'Golonianasso", "N'Tjikouna", "Nampé", "Niéna", "Ouéléssébougou", "Sagabari", "Sébékoro", "Sién", "Tienegue", "Toula", "Zégoua"]
          },
          {
            "nom": "Yorosso",
            "communes": ["Yorosso", "Boura", "Djamene", "Karangana", "Kassama", "Kéméné Tambo", "Kérédjikoro", "Kokolondou", "Kourouma", "M'Pénesso", "Mahou", "Mena", "N'Golonianasso", "N'Tjikouna", "Nampé", "Niéna", "Ouéléssébougou", "Sagabari", "Sébékoro", "Sién", "Tienegue", "Toula", "Yorosso", "Zégoua"]
          }
        ]
      },
      {
        "nom": "Ségou",
        "cercles": [
          {
            "nom": "Ségou",
            "communes": ["Ségou", "Baguinéda", "Bako", "Baranama", "Béléko", "Bellen", "Boussouma", "Cinzana", "Diédougou", "Diouna", "Dougouolo", "Farako", "Farako", "Fatiné", "Kami", "Katiena", "Kéniéro", "Konan", "Koulandougou", "Koulikoro", "Kourouma", "Markala", "Massala", "N'Gara", "N'Koumandougou", "Nampalari", "Niono", "Pélengana", "Sakoïba", "Sama Foulala", "Sansanding", "Sébékoro", "Sibila", "Souba", "Togou", "Touba"]
          },
          {
            "nom": "San",
            "communes": ["San", "Baramandougou", "Bénéna", "Dah", "Diakourouna", "Djéguena", "Fion", "Kassorola", "Koumana", "N'Gassola", "N'Goutjina", "Niéna", "Ouo", "Sagabari", "San", "Somo", "Ténenkou", "Téri", "Tesserela", "Togou", "Tourakolomba", "Wélé", "Yasso", "Zangasso"]
          },
          {
            "nom": "Niono",
            "communes": ["Niono", "Bénéna", "Dégué", "Dogo", "Dogofry", "Kéniéro", "Kogoni", "Kolongo", "Kouakourou", "N'Debougou", "N'Gourakoro", "Nampé", "Niono", "Pogo", "Siribala", "Sokolo", "Téri", "Tesserela", "Togou", "Yassosso"]
          },
          {
            "nom": "Macina",
            "communes": ["Macina", "Boky Were", "Bozo", "Dégué", "Dogo", "Dogofry", "Kéniéro", "Kogoni", "Kolongo", "Kouakourou", "Macina", "N'Debougou", "N'Gourakoro", "Nampé", "Pogo", "Siribala", "Sokolo", "Téri", "Tesserela", "Togou", "Yassosso"]
          },
          {
            "nom": "Bla",
            "communes": ["Bla", "Bénéna", "Dah", "Dianké", "Dianveli", "Djoula", "Doura", "Falo", "Kéméné Tambo", "Kokolondou", "Kourouma", "N'Golonianasso", "N'Tjikouna", "Nampé", "Niéna", "Ouéléssébougou", "Sagabari", "Sébékoro", "Sién", "Tienegue", "Toula", "Zégoua"]
          },
          {
            "nom": "Barouéli",
            "communes": ["Barouéli", "Bénéna", "Bla", "Djitamana", "Fagui", "Fakolo", "Gouadji Kao", "Kafouziela", "Kolondieba", "Konina", "Koniokoura", "Konseguela", "Koromo", "Kouentou", "Koulikoro", "Kouniana", "Logouana", "M'Pessoba", "N'Golonianasso", "N'Goutjina", "Nampé", "Niantaga", "N'Tjikouna", "Sincina", "Sinkolo", "Songo", "Songoua", "Tao", "Tienegue", "Woula", "Zangasso"]
          }
        ]
      },
      {
        "nom": "Mopti",
        "cercles": [
          {
            "nom": "Mopti",
            "communes": ["Mopti", "Bassirou", "Borondougou", "Dialloubé", "Fatoma", "Konna", "Korombana", "Koubaye", "Kounari", "Sio", "Socoura", "Sofara"]
          },
          {
            "nom": "Bandiagara",
            "communes": ["Bandiagara", "Bara Sara", "Dandoli", "Diamnati", "Dogani Béré", "Doucoumbo", "Douentza", "Kendé", "Kondi", "Lowol Guéou", "Metoum", "Ondougou", "Pél Maoudé", "Pétaka", "Sangha", "Sévaré", "Téké", "Tiouré", "Yoro"]
          },
          {
            "nom": "Bankass",
            "communes": ["Bankass", "Baye", "Diallassagou", "Dimbal Habé", "Kani Bozon", "Koulogon Habé", "Lessagou Habé", "Ouenkoro", "Sokoura", "Soubalo", "Tori"]
          },
          {
            "nom": "Douentza",
            "communes": ["Douentza", "Boni", "Dallah", "Dangol Boré", "Débent", "Gandamia", "Haire", "Korarou", "Koubel Tanga", "Koubewel Koundia", "Mondoro", "N'Gouma", "Pétaka", "Tédié", "Ténenkou", "Tiri", "Yoro"]
          },
          {
            "nom": "Koro",
            "communes": ["Koro", "Bamba", "Bondo", "Diankabou", "Dinangourou", "Dougouténé", "Koporokendie Na", "Koporo Pen", "Koporokendie Na", "Koporo Pen", "Madougou", "Pel Maoudé", "Sobé", "Yoro"]
          },
          {
            "nom": "Ténenkou",
            "communes": ["Ténenkou", "Diafarabé", "Diaka", "Dialloubé", "Farimaké", "Kona", "Kouakourou", "Ouro Modi", "Saré Dina", "Sio", "Sobé", "Soufouroulaye", "Togueré Coumbé"]
          },
          {
            "nom": "Youwarou",
            "communes": ["Youwarou", "Bimbere Tama", "Déboye", "Dirma", "Dongo", "Farimaké", "N'Dodjiga", "Sio"]
          }
        ]
      },
      {
        "nom": "Tombouctou",
        "cercles": [
          {
            "nom": "Tombouctou",
            "communes": ["Tombouctou", "Alafia", "Ber", "Bourem Inaly", "Dangha", "Goundam", "Lafia", "Salam", "Saraféré", "Tiénkour", "Tindirma", "Tongoss"]
          },
          {
            "nom": "Goundam",
            "communes": ["Goundam", "Alzounoub", "Bintagoungou", "Douékiré", "Adarmalane", "Essakane", "Raz El Ma", "Télemsi", "Tilemsi", "Tin Aicha"]
          },
          {
            "nom": "Diré",
            "communes": ["Diré", "Arham", "Bambara Maoudé", "Haibongo", "Kirchamba", "Kondi", "Sareyamou", "Tienkour", "Tindirma"]
          },
          {
            "nom": "Niafunké",
            "communes": ["Niafunké", "Banikane", "Dar Salam", "Dianké", "Fittouga", "Koumaïra", "Léré", "Soboundou", "Soumpi"]
          },
          {
            "nom": "Gourma-Rharous",
            "communes": ["Gourma-Rharous", "Bambara Maoudé", "Inadiatafane", "Rharous", "Serere", "Soboundou", "Soumpi"]
          }
        ]
      },
      {
        "nom": "Gao",
        "cercles": [
          {
            "nom": "Gao",
            "communes": ["Gao", "Anchawadi", "Gounzoureye", "Sony Aliber", "Tilemsi", "Tombouctou"]
          },
          {
            "nom": "Ansongo",
            "communes": ["Ansongo", "Bara", "Bourra", "Fougatène", "Talataye", "Tessit"]
          },
          {
            "nom": "Bourem",
            "communes": ["Bourem", "Bamba", "Taboye", "Tarkint", "Téméra"]
          },
          {
            "nom": "Ménaka",
            "communes": ["Ménaka", "Alata", "Andéramboukane", "Inékar", "Tidermène"]
          },
          {
            "nom": "Tin-Essako",
            "communes": ["Tin-Essako", "Adjelhoc", "Tessalit"]
          }
        ]
      },
      {
        "nom": "Kidal",
        "cercles": [
          {
            "nom": "Kidal",
            "communes": ["Kidal", "Abeibara", "Aguel'hoc", "Tessalit"]
          },
          {
            "nom": "Abeïbara",
            "communes": ["Abeïbara", "Tinzawatène"]
          },
          {
            "nom": "Tessalit",
            "communes": ["Tessalit", "Timtaghene"]
          }
        ]
      },
      {
        "nom": "Taoudénit",
        "cercles": [
          {
            "nom": "Taoudénit",
            "communes": ["Taoudénit", "Achouratt", "Al-Ourche", "Boudje-Béha", "Tessalit"]
          }
        ]
      },
      {
        "nom": "Bamako",
        "cercles": [
          {
            "nom": "Bamako",
            "communes": ["Commune I", "Commune II", "Commune III", "Commune IV", "Commune V", "Commune VI"]
          }
        ]
      }
    ]
  }



module.exports = {
  async up(queryInterface, Sequelize) {
    const villesData = [];
    let idx = 0;

    for (const region of mali.regions) {
      for (const cercle of region.cercles) {
        for (const commune of cercle.communes) {
          villesData.push({
            nom: commune,
            place_id: `seed_mali_${idx++}`,
            latitude: null,
            longitude: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
        }
      }
    }

    await queryInterface.bulkInsert('villes', villesData, {});
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete(
      'villes',
      { place_id: { [Sequelize.Op.like]: 'seed_mali_%' } },
      {},
    );
  },
};
