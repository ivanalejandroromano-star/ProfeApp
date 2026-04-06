export const SEED_DATA = {
  cursos: {
    "3A": {
      name: "3A",
      color: "#fb923c",
      schedule: "Viernes",
      shift: "Tarde",
      dayOfWeek: 5,
      isDividedByGroups: true,
      grupos: {
        G1: {
          nombre: "Grupo 1",
          alumnos: [
            "ALVAREZ Agustin", "AVILA ASCUA Bastian Tobias", "CASTEIN Lisandro", 
            "CUENCA CORTELEZZI Ivo Joaquin", "DEMECO Bruno Antonio", "DI SIRIO Matias Andres", 
            "ENRIQUEZ Luciano", "GUERRERO Felipe", "MARTINEZ QUIRINO Iñigo Francisco Alberto", 
            "MASSA Joaquin", "MENDEZ Valentin", "PRESERN Ramiro", "SAN FELIPE FERRARI Lucas", "VIONNET Nicolas"
          ]
        },
        G2: {
          nombre: "Grupo 2",
          alumnos: [
            "BLANCO CASTRO Nicolas", "BLASCO Gonzalo Ezequiel", "CHALIMONIUK", 
            "CONTE Santiago", "DONOSO MILA Dante Emiliano", "GARCIA Alma Agostina", 
            "GENTILE Luz Maria", "LUCA Zaira", "MEJUTO COTARELO Borja Joaquin", 
            "NIETO Owen Nahuel", "REVERSAT Priscila Melany", "RODRIGUEZ Mirko Andrés", 
            "SANTOS Naiara Sol", "SORRENTINO Victoria Maxima"
          ]
        }
      }
    },
    "3D": {
      name: "3D",
      color: "#818cf8",
      schedule: "Lunes",
      shift: "Mañana",
      dayOfWeek: 1,
      isDividedByGroups: true,
      grupos: {
        G1: {
          nombre: "Grupo 1",
          alumnos: [
            "BERTINETTI Lorenzo", "CAUDEVILLA Martina Daniela", "FAJER MONTI Amelie", 
            "LOPEZ SACCONE Bautista Ezequiel", "LOPEZ SALVIOLI Thiago Benjamín", "MENDOZA Rocco Danilo", 
            "MIRANDA GARCIA Jeliana Valentina", "MONTI LARRIVEY Ignacio", "PUPPI Tomás Hernán", 
            "SCIGLIANO Luka", "SPINELLI Mateo Ezequiel", "TOMAS SUAREZ Jazmin Guadalupe"
          ]
        },
        G2: {
          nombre: "Grupo 2",
          alumnos: [
            "BOTTEGONI Emanuel", "DE LEO Matteo", "DURE Mateo Dario", 
            "GAETO Fausto Ariel", "GERPE Lautaro Adrian", "LAMBERT Matias Nehuen", 
            "MEDINA MORENO Lucienne Noah", "OLIVIERI Matias Augusto", "PALACIN MARCHESOTTI Julian", 
            "PIAGGIO GOLDMAN Pedro", "TRIMARCHI BOSETTI Bautista", "TROCIUK LANESTOSA Danilo Ivan"
          ]
        }
      }
    },
    "3G": {
      name: "3G",
      color: "#34d399",
      schedule: "Viernes",
      shift: "Mañana",
      dayOfWeek: 5,
      isDividedByGroups: true,
      grupos: {
        G1: {
          nombre: "Grupo 1",
          alumnos: [
            "BANDEO MARTIN Tiziano", "CIRILLO Gianlucca", "DULCE Julian Ramiro", 
            "GAMBACCINI Pedro", "GATABRIA Fabricio Nicolás", "GIOVIO Benjamin", 
            "HERNANDEZ Marcos Octavio", "IBAÑEZ Santiago", "LLANES Ignacio Jose", 
            "MENICHELLI Lucas Martín", "SANTOS Francisco", "SAYANS Ignacio Emanuel"
          ]
        },
        G2: {
          nombre: "Grupo 2",
          alumnos: [
            "BARRIENTOS Lautaro Santino", "CARRETERO Joaquín Gabriel", "CASANOVAS Benjamín Carlos", 
            "FERREYRO Juan Ignacio", "FERRIN KORDUNER Bastian Ezequiel", "MAZZEO Abril", 
            "MISISCA Benicio Giuliano", "NOGUEYRA Micaela Zoe", "POLCHI Ian Gabriel", 
            "QUIROGA RUIZ Valentina Sofia", "RASQUIN MORELLO Gael Nicolas", "SELVA Franco", "ZALAZAR Sophia Amelie"
          ]
        }
      }
    }
  },
  evaluaciones: [
    {
      title: "Probador de Cables PCB",
      icon: "🔌",
      type: "Proyecto",
      description: "Construcción y soldadura de un probador de cables en placa de circuito impreso.",
      date: new Date().toISOString().split('T')[0],
      criteria: ["Calidad de soldadura", "Exactitud del circuito", "Presentación", "Funcionamiento", "Esfuerzo y dedicación"],
      steps: [
        { label: "Inicio", icon: "🏠" },
        { label: "Materiales", icon: "📦" },
        { label: "Preparar placa", icon: "✨" },
        { label: "Recortar", icon: "✂️" },
        { label: "Planchar", icon: "🔥" },
        { label: "Remojar papel", icon: "💧" },
        { label: "Ácido", icon: "⚗️" },
        { label: "Limpiar pistas", icon: "🧽" },
        { label: "Serigrafía", icon: "🖨️" },
        { label: "Agujeros", icon: "🔩" },
        { label: "Componentes", icon: "🔌" },
        { label: "Soldadura", icon: "🔧" },
        { label: "Prueba final", icon: "🎉" }
      ]
    }
  ]
};
