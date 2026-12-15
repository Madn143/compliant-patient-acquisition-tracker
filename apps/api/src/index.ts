import { app } from './app';
import { assertProductionEnvironment } from './auth';

assertProductionEnvironment();

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => console.log(`Demo API listening on ${port}`));
