import 'dotenv/config';
import { app } from './app.js';
import { initDatabase } from './db.js';

const PORT = Number(process.env.PORT || 4000);

// prepara las tablas nuevas y prende el servidor
initDatabase()
    .then(() => {
        app.listen(PORT, () => {
            console.log(`API de QuizCloud corriendo en el puerto ${PORT}`);
        });
    })
    .catch((err) => {
        console.error('Error al preparar la base de datos:', err);
    });
