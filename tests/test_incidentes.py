import datetime
import unittest
from pydantic import ValidationError

from backend.repositories.incidentes import IncidenteRepository
from backend.schemas.auth import UserRegister
from backend.schemas.incidentes import (
    EstadoIncidente,
    GravedadIncidente,
    IncidenteCreate,
    IncidenteUpdate,
    TipoResiduo,
)
from backend.schemas.personas import PersonaCreate
from backend.services.exceptions import (
    IncidenteNotFoundError,
    InvalidStateTransitionError,
)
from backend.services.incidentes import IncidenteService


class TestIncidentesModule(unittest.TestCase):
    def setUp(self):
        self.repo = IncidenteRepository(use_memory_only=True)
        self.service = IncidenteService(self.repo)

    def test_registro_reporte_ciudadano(self):
        payload = IncidenteCreate(
            latitud=-12.0653,
            longitud=-75.2049,
            direccion_referencia="Av. Ferrocarril 123",
            distrito="Huancayo Centro",
            tipo_residuo=TipoResiduo.PLASTICOS,
            detalles="Acumulación de residuos plásticos en la vía peatonal.",
            evidencia_url="https://ejemplo.com/foto.jpg",
        )
        reporte = self.service.registrar_reporte(payload)

        self.assertIsNotNone(reporte.id)
        self.assertTrue(reporte.codigo_alerta.startswith("ECO-HYO-"))
        self.assertEqual(reporte.estado, EstadoIncidente.PENDIENTE)
        self.assertEqual(reporte.gravedad, GravedadIncidente.MEDIA)
        self.assertEqual(reporte.distrito, "Huancayo Centro")

    def test_gravedad_peligrosa(self):
        payload = IncidenteCreate(
            latitud=-12.0540,
            longitud=-75.2160,
            direccion_referencia="Orillas Río Shullcas",
            distrito="El Tambo",
            tipo_residuo=TipoResiduo.PELIGROSOS,
            detalles="Residuos punzocortantes y frascos de laboratorio abandonados.",
        )
        reporte = self.service.registrar_reporte(payload)
        self.assertEqual(reporte.gravedad, GravedadIncidente.CRITICA)

    def test_actualizacion_estado_fiscalizacion_y_historial(self):
        todos = self.service.listar_incidentes()
        self.assertTrue(len(todos) > 0)
        primer = todos[0]

        update_data = IncidenteUpdate(
            estado=EstadoIncidente.RESUELTO,
            observaciones_fiscalizacion="Limpieza ejecutada por brigada ambiental.",
        )
        actualizado = self.service.actualizar_estado(
            primer.id,
            update_data,
            id_usuario_fiscalizador=1,
            fiscalizador_email="fiscalizador@ecolife.pe",
        )

        self.assertIsNotNone(actualizado)
        self.assertEqual(actualizado.estado, EstadoIncidente.RESUELTO)
        self.assertIsNotNone(actualizado.fecha_atencion)
        self.assertEqual(actualizado.fiscalizador_email, "fiscalizador@ecolife.pe")

        detalle = self.service.consultar_por_codigo(primer.codigo_alerta)
        self.assertEqual(detalle.incidente.id, primer.id)
        self.assertGreaterEqual(len(detalle.historial), 2)

    def test_regla_observacion_obligatoria_al_resolver(self):
        todos = self.service.listar_incidentes(estado="Pendiente")
        self.assertTrue(len(todos) > 0)
        with self.assertRaises(InvalidStateTransitionError):
            self.service.actualizar_estado(
                todos[0].id,
                IncidenteUpdate(estado=EstadoIncidente.RESUELTO, observaciones_fiscalizacion=""),
            )

    def test_regla_transicion_resuelto_a_pendiente_bloqueada(self):
        resueltos = self.service.listar_incidentes(estado="Resuelto")
        self.assertTrue(len(resueltos) > 0)
        with self.assertRaises(InvalidStateTransitionError):
            self.service.actualizar_estado(
                resueltos[0].id,
                IncidenteUpdate(
                    estado=EstadoIncidente.PENDIENTE,
                    observaciones_fiscalizacion="Intento inválido",
                ),
            )

    def test_consulta_codigo_inexistente(self):
        with self.assertRaises(IncidenteNotFoundError):
            self.service.consultar_por_codigo("ECO-HYO-99999")

    def test_kpis_dashboard(self):
        metricas = self.service.obtener_metricas_dashboard()
        self.assertGreater(metricas.total_alertas, 0)
        self.assertIsInstance(metricas.tiempo_promedio_respuesta, str)
        self.assertIn("horas", metricas.tiempo_promedio_respuesta)


class TestValidacionesEsquemas(unittest.TestCase):
    def test_rechaza_distrito_invalido(self):
        with self.assertRaises(ValidationError):
            IncidenteCreate(
                latitud=-12.06,
                longitud=-75.20,
                direccion_referencia="Av. Principal 100",
                distrito="Distrito Desconocido",
                tipo_residuo=TipoResiduo.PLASTICOS,
                detalles="Botellas acumuladas en esquina.",
            )

    def test_rechaza_fecha_nacimiento_futura(self):
        manana = datetime.date.today() + datetime.timedelta(days=1)
        with self.assertRaises(ValidationError):
            PersonaCreate(dni="12345678", nombre="Ana Torres", fecha_nacimiento=manana)

    def test_rechaza_email_y_password_debiles(self):
        with self.assertRaises(ValidationError):
            UserRegister(email="no-es-correo", password="Password1")
        with self.assertRaises(ValidationError):
            UserRegister(email="ana@ecolife.pe", password="sololetras")


if __name__ == "__main__":
    unittest.main()
