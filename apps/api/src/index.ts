import { app } from './app';
import { assertProductionEnvironment } from './auth';

assertProductionEnvironment();

const port = Number(process.env.PORT ?? 4000);
const host = process.env.HOST;
const onListening = () => console.log(`Demo API listening on ${port}`);
if (host) app.listen(port, host, onListening);
else app.listen(port, onListening);
