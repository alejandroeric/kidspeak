-- 007: nivel Avanzado (B1, Cambridge Preliminary).
-- Se aplica a mano, igual que 001 a 006.
-- El adulto puede elegirlo al cargar una tarea, al modificar un tema cargado y en el perfil.
-- Solo suma un valor al tipo: no cambia ni borra nada de lo guardado.

alter type kidspeak.nivel_cefr add value if not exists 'B1';
