<template>
    <div class="min-h-screen bg-slate-900 text-slate-100 p-6 sm:p-8 font-sans">
        <!-- PANTALLA DE LOGIN Y REGISTRO -->
        <div v-if="!currentUser" class="max-w-md mx-auto mt-10 bg-slate-800 p-6 rounded-xl border border-slate-700 space-y-5">
            <div class="text-center">
                <h1 class="text-3xl font-bold text-indigo-400">QuizCloud</h1>
                <p class="text-slate-400 text-sm mt-1">
                    {{ authMode === 'login' ? 'Inicia sesión con tu cuenta' : 'Crea tu cuenta de Profesor o Estudiante' }}
                </p>
            </div>

            <div class="grid grid-cols-2 gap-2">
                <button
                    type="button"
                    @click="switchAuthMode('login')"
                    :class="authMode === 'login' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400'"
                    class="py-2 rounded-lg text-sm font-semibold border border-slate-700"
                >
                    Iniciar sesión
                </button>
                <button
                    type="button"
                    @click="switchAuthMode('register')"
                    :class="authMode === 'register' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400'"
                    class="py-2 rounded-lg text-sm font-semibold border border-slate-700"
                >
                    Crear cuenta
                </button>
            </div>

            <!-- selector de rol solo cuando se registra -->
            <div v-if="authMode === 'register'" class="grid grid-cols-2 gap-2">
                <button
                    type="button"
                    @click="authForm.role = 'student'"
                    :class="authForm.role === 'student' ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-slate-400'"
                    class="py-2 rounded-lg text-sm font-semibold border border-slate-700"
                >
                    Soy Estudiante
                </button>
                <button
                    type="button"
                    @click="authForm.role = 'teacher'"
                    :class="authForm.role === 'teacher' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400'"
                    class="py-2 rounded-lg text-sm font-semibold border border-slate-700"
                >
                    Soy Profesor
                </button>
            </div>

            <div class="space-y-3">
                <input
                    v-if="authMode === 'register'"
                    v-model="authForm.name"
                    type="text"
                    placeholder="Nombre completo"
                    class="w-full p-3 rounded bg-slate-900 border border-slate-700 text-white"
                />
                <input
                    v-model="authForm.email"
                    type="email"
                    placeholder="Correo electrónico"
                    class="w-full p-3 rounded bg-slate-900 border border-slate-700 text-white"
                />
                <input
                    v-model="authForm.password"
                    type="password"
                    placeholder="Contraseña (mínimo 4 caracteres)"
                    @keyup.enter="submitAuth"
                    class="w-full p-3 rounded bg-slate-900 border border-slate-700 text-white"
                />
            </div>

            <p v-if="authError" class="text-sm text-rose-400">{{ authError }}</p>

            <button
                type="button"
                :disabled="isAuthenticating"
                @click="submitAuth"
                class="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold"
            >
                {{ isAuthenticating ? 'Validando...' : authMode === 'login' ? 'Entrar' : 'Registrarme' }}
            </button>
        </div>

        <!-- APLICACION PRINCIPAL -->
        <div v-else class="max-w-4xl mx-auto space-y-8">
            <header class="border-b border-slate-700 pb-4 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
                <div>
                    <h1 class="text-3xl font-bold text-indigo-400">QuizCloud</h1>
                    <p class="text-slate-400 text-sm">
                        {{ currentUser.role === 'teacher' ? 'Panel de Profesor 📑' : 'Panel de Estudiante 📝' }}
                    </p>
                </div>

                <nav class="flex flex-wrap items-center gap-2">
                    <template v-if="currentUser.role === 'teacher'">
                        <button
                            type="button"
                            @click="openTeacherGroupsTab"
                            :class="activeTab === 'groups' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300'"
                            class="px-4 py-2 rounded-lg text-sm font-medium"
                        >
                            Mis Grupos ({{ groups.length }})
                        </button>
                        <button
                            type="button"
                            @click="openManageTab"
                            :class="activeTab === 'manage' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300'"
                            class="px-4 py-2 rounded-lg text-sm font-medium"
                        >
                            Cuestionarios ({{ quizzes.length }})
                        </button>
                        <button
                            type="button"
                            @click="openHistoryTab"
                            :class="activeTab === 'history' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300'"
                            class="px-4 py-2 rounded-lg text-sm font-medium"
                        >
                            Resultados ({{ attempts.length }})
                        </button>
                    </template>

                    <template v-else>
                        <button
                            type="button"
                            @click="openStudentGroupsTab"
                            :class="activeTab === 'take' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'"
                            class="px-4 py-2 rounded-lg text-sm font-medium"
                        >
                            Mis Grupos ({{ groups.length }})
                        </button>
                        <button
                            type="button"
                            @click="openHistoryTab"
                            :class="activeTab === 'history' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'"
                            class="px-4 py-2 rounded-lg text-sm font-medium"
                        >
                            Mis Resultados ({{ attempts.length }})
                        </button>
                    </template>

                    <span class="text-xs text-slate-400 px-2">
                        {{ currentUser.name }}
                    </span>
                    <button
                        type="button"
                        @click="logout"
                        class="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs text-rose-300 border border-slate-700"
                    >
                        Salir
                    </button>
                </nav>
            </header>

            <!-- VISTA PROFESOR: grupos-->
            <div v-if="activeTab === 'groups' && currentUser.role === 'teacher'" class="space-y-8">
                <!-- vista dedicada cuando el profe entra a un grupo -->
                <template v-if="openedGroup">
                    <section class="bg-slate-800 p-6 rounded-xl border border-slate-700 space-y-4">
                        <button
                            type="button"
                            @click="openedGroup = null"
                            class="text-xs text-indigo-300 hover:underline"
                        >
                            ← Volver a mis grupos
                        </button>

                        <div class="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4">
                            <div>
                                <div class="flex items-center gap-2 flex-wrap">
                                    <h2 class="text-2xl font-bold text-white">{{ openedGroup.name }}</h2>
                                    <span class="px-2.5 py-0.5 rounded bg-indigo-950 border border-indigo-700 text-xs font-mono text-indigo-200">
                                        Código: {{ openedGroup.code }}
                                    </span>
                                </div>
                                <p v-if="openedGroup.description" class="text-sm text-slate-400 mt-1">
                                    {{ openedGroup.description }}
                                </p>
                                <p class="text-xs text-slate-500 mt-1">
                                    {{ openedGroup.student_count }} alumnos inscritos
                                </p>
                            </div>

                            <div class="flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    @click="copyGroupCode(openedGroup.code)"
                                    class="px-3 py-2 rounded bg-slate-900 hover:bg-slate-700 border border-slate-600 text-xs text-slate-200"
                                >
                                    {{ copiedCode === openedGroup.code ? '¡Copiado!' : 'Copiar código' }}
                                </button>
                                <button
                                    type="button"
                                    @click="goCreateQuizForGroup(openedGroup.id)"
                                    class="px-4 py-2 rounded bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white"
                                >
                                    + Crear examen aquí
                                </button>
                            </div>
                        </div>
                    </section>

                    <section class="bg-slate-800 p-6 rounded-xl border border-slate-700 space-y-4">
                        <h3 class="text-lg font-semibold text-white">
                            Exámenes de este grupo ({{ openedGroupQuizzes.length }})
                        </h3>

                        <div v-if="openedGroupQuizzes.length === 0" class="text-sm text-slate-400">
                            Este grupo todavía no tiene exámenes. Dale clic en "+ Crear examen aquí".
                        </div>

                        <div v-else class="grid gap-3">
                            <div
                                v-for="quiz in openedGroupQuizzes"
                                :key="quiz.id"
                                class="p-4 bg-slate-900 rounded-lg border border-slate-700 flex justify-between items-center gap-3"
                            >
                                <div>
                                    <h4 class="font-bold text-indigo-300">{{ quiz.title }}</h4>
                                    <p class="text-sm text-slate-400">{{ quiz.description }}</p>
                                </div>
                                <div class="flex items-center gap-2">
                                    <span class="px-3 py-1 bg-slate-800 rounded text-xs text-slate-300">
                                        {{ quiz.question_count }} preg. · ⏱ {{ quiz.time_limit_minutes || 10 }} min
                                    </span>
                                    <button
                                        @click="deleteQuiz(quiz.id, quiz.title)"
                                        type="button"
                                        class="px-3 py-1.5 rounded bg-rose-900 hover:bg-rose-800 text-xs text-rose-200"
                                    >
                                        Eliminar
                                    </button>
                                </div>
                            </div>
                        </div>
                    </section>
                </template>

                <!-- lista principal de grupos del profe -->
                <template v-else>
                    <section class="bg-slate-800 p-6 rounded-xl border border-slate-700 space-y-4">
                        <h2 class="text-xl font-semibold text-white">Crear Nuevo Grupo</h2>
                        <div class="grid gap-3">
                            <input
                                v-model="newGroup.name"
                                type="text"
                                placeholder="Nombre del grupo (ej. Cómputo en la Nube 7A)"
                                class="w-full p-3 rounded bg-slate-900 border border-slate-700 text-white"
                            />
                            <input
                                v-model="newGroup.description"
                                type="text"
                                placeholder="Descripción corta (opcional)"
                                class="w-full p-3 rounded bg-slate-900 border border-slate-700 text-white"
                            />
                        </div>
                        <button
                            type="button"
                            :disabled="isCreatingGroup"
                            @click="createGroup"
                            class="px-6 py-2 rounded bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold"
                        >
                            {{ isCreatingGroup ? 'Creando...' : 'Crear Grupo' }}
                        </button>
                        <p v-if="groupFeedback" :class="groupIsError ? 'text-rose-400' : 'text-emerald-400'" class="text-sm">
                            {{ groupFeedback }}
                        </p>
                    </section>

                    <section class="bg-slate-800 p-6 rounded-xl border border-slate-700 space-y-4">
                        <h2 class="text-xl font-semibold text-white">Mis Grupos ({{ groups.length }})</h2>
                        <div v-if="groups.length === 0" class="text-sm text-slate-400">
                            Todavía no tienes grupos. Crea uno arriba para empezar a subir exámenes.
                        </div>
                        <div v-else class="grid gap-3">
                            <div
                                v-for="group in groups"
                                :key="group.id"
                                class="p-4 bg-slate-900 rounded-lg border border-slate-700 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3"
                            >
                                <div>
                                    <div class="flex items-center gap-2 flex-wrap">
                                        <h3 class="font-bold text-indigo-300">{{ group.name }}</h3>
                                        <span class="px-2.5 py-0.5 rounded bg-indigo-950 border border-indigo-700 text-xs font-mono text-indigo-200">
                                            Código: {{ group.code }}
                                        </span>
                                    </div>
                                    <p v-if="group.description" class="text-sm text-slate-400 mt-1">{{ group.description }}</p>
                                    <p class="text-xs text-slate-500 mt-1">
                                        {{ group.student_count }} alumnos · {{ group.quiz_count }} exámenes
                                    </p>
                                </div>
                                <div class="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        @click="openedGroup = group"
                                        class="px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white"
                                    >
                                        Entrar al grupo →
                                    </button>
                                    <button
                                        type="button"
                                        @click="copyGroupCode(group.code)"
                                        class="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs text-slate-200"
                                    >
                                        {{ copiedCode === group.code ? '¡Copiado!' : 'Copiar código' }}
                                    </button>
                                    <button
                                        type="button"
                                        @click="deleteGroup(group.id, group.name)"
                                        class="px-3 py-1.5 rounded bg-rose-900 hover:bg-rose-800 text-xs text-rose-200"
                                    >
                                        Eliminar
                                    </button>
                                </div>
                            </div>
                        </div>
                    </section>
                </template>
            </div>

            <!-- VISTA PROFESOR: cuestionarios  -->
            <div v-else-if="activeTab === 'manage' && currentUser.role === 'teacher'" class="space-y-8">
                <section class="bg-slate-800 p-6 rounded-xl border border-slate-700 space-y-4">
                    <h2 class="text-xl font-semibold text-white">Crear Nuevo Cuestionario</h2>

                    <div v-if="groups.length === 0" class="p-4 rounded bg-amber-950/60 border border-amber-700 text-sm text-amber-200">
                        Primero crea un grupo en la pestaña <strong>Mis Grupos</strong> para poder asignar tu examen.
                    </div>

                    <template v-else>
                        <div class="grid gap-4">
                            <div class="grid sm:grid-cols-2 gap-4">
                                <div>
                                    <label class="block text-xs text-slate-400 mb-1">Grupo:</label>
                                    <select
                                        v-model.number="newQuiz.group_id"
                                        class="w-full p-3 rounded bg-slate-900 border border-slate-700 text-white"
                                    >
                                        <option :value="0" disabled>Selecciona un grupo...</option>
                                        <option v-for="g in groups" :key="g.id" :value="g.id">
                                            {{ g.name }}
                                        </option>
                                    </select>
                                </div>
                                <div>
                                    <label class="block text-xs text-slate-400 mb-1">Tiempo límite (minutos):</label>
                                    <input
                                        v-model.number="newQuiz.time_limit_minutes"
                                        type="number"
                                        min="1"
                                        max="180"
                                        class="w-full p-3 rounded bg-slate-900 border border-slate-700 text-white"
                                    />
                                </div>
                            </div>
                            <input
                                v-model="newQuiz.title"
                                type="text"
                                placeholder="Título del examen (ej. Parcial 1 Cómputo en la Nube)"
                                class="w-full p-3 rounded bg-slate-900 border border-slate-700 text-white"
                            />
                            <textarea
                                v-model="newQuiz.description"
                                placeholder="Descripción o instrucciones para el alumno..."
                                class="w-full p-3 rounded bg-slate-900 border border-slate-700 text-white"
                            ></textarea>
                        </div>

                        <div v-for="(q, qIndex) in newQuiz.questions" :key="qIndex" class="p-4 bg-slate-900 rounded-lg border border-slate-700 space-y-3">
                            <div class="flex justify-between items-center">
                                <span class="font-medium text-indigo-300">Pregunta {{ qIndex + 1 }}</span>
                                <button
                                    v-if="newQuiz.questions.length > 1"
                                    type="button"
                                    @click="removeQuestion(qIndex)"
                                    class="text-xs text-rose-400 hover:text-rose-300"
                                >
                                    Quitar
                                </button>
                            </div>
                            <input
                                v-model="q.question_text"
                                type="text"
                                placeholder="Escribe la pregunta aquí..."
                                class="w-full p-2 rounded bg-slate-800 border border-slate-600 text-white"
                            />
                            <div class="space-y-2 pl-4 border-l-2 border-indigo-500">
                                <div v-for="(opt, oIndex) in q.options" :key="oIndex" class="flex items-center gap-3">
                                    <input
                                        type="radio"
                                        :name="'correct-' + qIndex"
                                        :checked="opt.is_correct"
                                        @change="setCorrectOption(qIndex, oIndex)"
                                    />
                                    <input
                                        v-model="opt.option_text"
                                        type="text"
                                        :placeholder="'Opción ' + (oIndex + 1)"
                                        class="flex-1 p-2 rounded bg-slate-800 border border-slate-700 text-sm text-white"
                                    />
                                    <span v-if="opt.is_correct" class="text-xs text-emerald-400 font-semibold">Correcta</span>
                                </div>
                            </div>
                        </div>

                        <div class="flex gap-4 pt-2">
                            <button @click="addQuestion" type="button" class="px-4 py-2 rounded bg-slate-700 hover:bg-slate-600 text-sm font-medium">
                                Agregar Pregunta
                            </button>
                            <button @click="saveQuiz" :disabled="isSaving" type="button" class="px-6 py-2 rounded bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold">
                                {{ isSaving ? 'Guardando...' : 'Guardar Cuestionario' }}
                            </button>
                        </div>
                        <p v-if="feedback" :class="isError ? 'text-rose-400' : 'text-emerald-400'" class="text-sm pt-2">{{ feedback }}</p>
                    </template>
                </section>

                <section class="bg-slate-800 p-6 rounded-xl border border-slate-700 space-y-4">
                    <div class="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                        <h2 class="text-xl font-semibold text-white">Cuestionarios Diseñados ({{ filteredQuizzes.length }})</h2>
                        <select
                            v-model.number="selectedGroupFilter"
                            class="p-2 rounded bg-slate-900 border border-slate-700 text-sm text-white"
                        >
                            <option :value="0">Todos mis grupos</option>
                            <option v-for="g in groups" :key="g.id" :value="g.id">{{ g.name }}</option>
                        </select>
                    </div>

                    <div v-if="filteredQuizzes.length === 0" class="text-slate-400 text-sm">No hay cuestionarios en este grupo todavía.</div>
                    <div v-else class="grid gap-3">
                        <div v-for="quiz in filteredQuizzes" :key="quiz.id" class="p-4 bg-slate-900 rounded-lg border border-slate-700 flex justify-between items-center gap-3">
                            <div>
                                <div class="flex items-center gap-2 flex-wrap">
                                    <h3 class="font-bold text-indigo-300">{{ quiz.title }}</h3>
                                    <span v-if="quiz.group_name" class="px-2 py-0.5 rounded bg-slate-800 text-xs text-slate-300">
                                        {{ quiz.group_name }}
                                    </span>
                                </div>
                                <p class="text-sm text-slate-400">{{ quiz.description }}</p>
                            </div>
                            <div class="flex items-center gap-2">
                                <span class="px-3 py-1 bg-slate-800 rounded text-xs text-slate-300">
                                    {{ quiz.question_count }} preg. · ⏱ {{ quiz.time_limit_minutes || 10 }} min
                                </span>
                                <button @click="deleteQuiz(quiz.id, quiz.title)" type="button" class="px-3 py-1.5 rounded bg-rose-900 hover:bg-rose-800 text-xs text-rose-200">
                                    Eliminar
                                </button>
                            </div>
                        </div>
                    </div>
                </section>
            </div>

            <!-- VISTA ALUMNO: grupo sy examens -->
            <div v-else-if="activeTab === 'take'" class="space-y-6">
                <!-- 1) si YA abrio un examen para resolverlo -->
                <section v-if="activeQuiz" class="bg-slate-800 p-6 rounded-xl border border-slate-700 space-y-5">
                    <p v-if="takeError" class="text-sm text-rose-400">{{ takeError }}</p>

                    <!-- resultado calificado por el backend -->
                    <div v-if="attemptResult" class="space-y-4">
                        <div class="p-4 bg-slate-900 rounded-lg border border-emerald-600 space-y-1">
                            <h3 class="text-xl font-bold text-emerald-400">
                                Calificación: {{ attemptResult.summary.score }} / 100
                            </h3>
                            <p class="text-sm text-slate-300">
                                Alumno: {{ attemptResult.attempt.student_name }} ({{ attemptResult.summary.correct_count }}/{{ attemptResult.summary.total_questions }} correctas)
                            </p>
                            <p v-if="wasTimeExpired" class="text-xs text-amber-300 pt-1">
                                Se acabó el tiempo y el examen se envió automáticamente.
                            </p>
                        </div>
                        <div v-for="(item, idx) in attemptResult.details" :key="item.question_id" class="p-3 bg-slate-900 rounded-lg border border-slate-700 text-sm">
                            <p class="font-medium text-white">{{ idx + 1 }}. {{ item.question_text }}</p>
                            <p :class="item.is_correct ? 'text-emerald-400' : 'text-rose-400'">
                                Tu respuesta: {{ item.selected_option_text }} ({{ item.is_correct ? 'Correcta' : 'Incorrecta' }})
                            </p>
                            <p v-if="!item.is_correct" class="text-emerald-300">Correcta: {{ item.correct_option_text }}</p>
                        </div>
                        <div class="flex gap-3">
                            <button @click="exitActiveQuiz" type="button" class="px-4 py-2 rounded bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold text-white">
                                Volver al grupo
                            </button>
                        </div>
                    </div>

                    <!-- formulario del examen con temporizador -->
                    <div v-else class="space-y-4">
                        <div class="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4">
                            <div>
                                <h3 class="text-xl font-bold text-indigo-300">{{ activeQuiz.title }}</h3>
                                <p class="text-sm text-slate-400">{{ activeQuiz.description }}</p>
                                <p v-if="activeQuiz.group_name" class="text-xs text-slate-500 mt-1">
                                    {{ activeQuiz.group_name }} · Prof. {{ activeQuiz.teacher_name }}
                                </p>
                            </div>
                            <div class="flex items-center gap-3">
                                <span
                                    :class="timeLeftSeconds <= 60 ? 'bg-rose-950 border-rose-600 text-rose-300' : 'bg-slate-900 border-indigo-600 text-indigo-300'"
                                    class="px-3 py-1.5 rounded-lg border font-mono text-sm font-bold"
                                >
                                    ⏱ {{ formattedTimeLeft }}
                                </span>
                                <button @click="exitActiveQuiz" type="button" class="text-xs text-slate-400 hover:text-white">
                                    ← Volver
                                </button>
                            </div>
                        </div>

                        <div v-for="(q, qIndex) in activeQuiz.questions" :key="q.id" class="p-4 bg-slate-900 rounded-lg border border-slate-700 space-y-2">
                            <p class="font-medium text-white">{{ qIndex + 1 }}. {{ q.question_text }}</p>
                            <label v-for="opt in q.options" :key="opt.id" class="flex items-center gap-3 p-2 rounded bg-slate-800 cursor-pointer text-sm">
                                <input type="radio" :name="'ans-' + q.id" :value="opt.id" v-model="selectedAnswers[q.id]" />
                                <span>{{ opt.option_text }}</span>
                            </label>
                        </div>
                        <button @click="submitAttempt(false)" :disabled="isSubmitting" type="button" class="px-6 py-2 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold">
                            {{ isSubmitting ? 'Calificando...' : 'Enviar Respuestas' }}
                        </button>
                    </div>
                </section>

                <!-- vista dedicada cuando el alumno entra a un grupo -->
                <template v-else-if="openedGroup">
                    <section class="bg-slate-800 p-6 rounded-xl border border-slate-700 space-y-3">
                        <button
                            type="button"
                            @click="openedGroup = null"
                            class="text-xs text-emerald-400 hover:underline"
                        >
                            ← Volver a mis grupos
                        </button>
                        <div>
                            <h2 class="text-2xl font-bold text-white">{{ openedGroup.name }}</h2>
                            <p class="text-sm text-indigo-300 mt-0.5">Prof. {{ openedGroup.teacher_name }}</p>
                            <p v-if="openedGroup.description" class="text-sm text-slate-400 mt-1">
                                {{ openedGroup.description }}
                            </p>
                        </div>
                    </section>

                    <section class="bg-slate-800 p-6 rounded-xl border border-slate-700 space-y-4">
                        <h3 class="text-lg font-semibold text-white">
                            Exámenes de este grupo ({{ openedGroupQuizzes.length }})
                        </h3>
                        <p v-if="takeError" class="text-sm text-rose-400">{{ takeError }}</p>

                        <div v-if="openedGroupQuizzes.length === 0" class="text-sm text-slate-400">
                            Tu profesor todavía no ha publicado exámenes en este grupo.
                        </div>

                        <div v-else class="space-y-3">
                            <div
                                v-for="quiz in openedGroupQuizzes"
                                :key="quiz.id"
                                class="p-4 bg-slate-900 rounded-lg border border-slate-700 flex justify-between items-center gap-3"
                            >
                                <div>
                                    <h4 class="font-bold text-indigo-300">{{ quiz.title }}</h4>
                                    <p class="text-sm text-slate-400">{{ quiz.description }}</p>
                                    <p class="text-xs text-slate-500 mt-1">
                                        {{ quiz.question_count }} preguntas · ⏱ {{ quiz.time_limit_minutes || 10 }} min · 1 intento
                                    </p>
                                </div>

                                <!-- si ya lo hizo, no deja repetirlo; solo ver resultado -->
                                <div v-if="quiz.my_attempt_id" class="flex items-center gap-2">
                                    <span class="px-3 py-1 rounded bg-slate-800 text-xs font-semibold text-emerald-400">
                                        Completado ({{ quiz.my_score }}%)
                                    </span>
                                    <button
                                        @click="openAttemptFromQuiz(quiz.my_attempt_id)"
                                        type="button"
                                        class="px-3 py-2 rounded bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white"
                                    >
                                        Ver resultado
                                    </button>
                                </div>

                                <button
                                    v-else
                                    @click="startQuiz(quiz.id)"
                                    type="button"
                                    class="px-4 py-2 rounded bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
                                >
                                    Iniciar
                                </button>
                            </div>
                        </div>
                    </section>
                </template>

                <!--  lista principal de grupos del alumno + unirse con codigo -->
                <template v-else>
                    <section class="bg-slate-800 p-6 rounded-xl border border-slate-700 space-y-3">
                        <h2 class="text-lg font-semibold text-white">Unirme a un grupo</h2>
                        <div class="flex gap-3">
                            <input
                                v-model="joinCode"
                                type="text"
                                placeholder="Escribe el código que te dio tu profesor (ej. A7K9P2)"
                                @keyup.enter="joinGroup"
                                class="flex-1 p-3 rounded bg-slate-900 border border-slate-700 text-white uppercase"
                            />
                            <button
                                type="button"
                                :disabled="isJoiningGroup"
                                @click="joinGroup"
                                class="px-5 py-2 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold"
                            >
                                {{ isJoiningGroup ? 'Uniendo...' : 'Unirme' }}
                            </button>
                        </div>
                        <p v-if="joinFeedback" :class="joinIsError ? 'text-rose-400' : 'text-emerald-400'" class="text-sm">
                            {{ joinFeedback }}
                        </p>
                    </section>

                    <section class="bg-slate-800 p-6 rounded-xl border border-slate-700 space-y-4">
                        <h2 class="text-lg font-semibold text-white">Mis Grupos ({{ groups.length }})</h2>
                        <div v-if="groups.length === 0" class="text-sm text-slate-400">
                            Aún no estás en ningún grupo. Pide el código a tu profesor e ingrésalo arriba.
                        </div>
                        <div v-else class="grid sm:grid-cols-2 gap-3">
                            <div
                                v-for="g in groups"
                                :key="g.id"
                                @click="openedGroup = g"
                                class="p-4 rounded-lg border border-slate-700 hover:border-emerald-500 bg-slate-900 cursor-pointer space-y-2 transition"
                            >
                                <div>
                                    <p class="font-bold text-indigo-300">{{ g.name }}</p>
                                    <p class="text-xs text-slate-400">Prof. {{ g.teacher_name }}</p>
                                </div>
                                <div class="flex justify-between items-center pt-1">
                                    <span class="text-xs text-emerald-400">{{ g.quiz_count }} exámenes</span>
                                    <span class="text-xs text-slate-300 font-medium">Entrar →</span>
                                </div>
                            </div>
                        </div>
                    </section>
                </template>
            </div>

            <!-- VISTA HISTORIAL DE RESULTADOS  -->
            <section v-else class="bg-slate-800 p-6 rounded-xl border border-slate-700 space-y-4">
                <div class="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                    <h2 class="text-xl font-semibold text-white">
                        {{ currentUser.role === 'teacher' ? 'Resultados de mis Grupos' : 'Mis Resultados' }}
                    </h2>
                    <select
                        v-if="currentUser.role === 'teacher' && groups.length > 0"
                        v-model.number="historyGroupFilter"
                        @change="fetchAttempts"
                        class="p-2 rounded bg-slate-900 border border-slate-700 text-sm text-white"
                    >
                        <option :value="0">Todos mis grupos</option>
                        <option v-for="g in groups" :key="g.id" :value="g.id">{{ g.name }}</option>
                    </select>
                </div>

                <div v-if="attempts.length === 0" class="text-sm text-slate-400">Aún no hay intentos registrados.</div>
                <div v-else class="space-y-3">
                    <div v-for="item in attempts" :key="item.id" class="p-4 bg-slate-900 rounded-lg border border-slate-700 flex justify-between items-center gap-3">
                        <div>
                            <p class="font-bold text-white">{{ item.student_name }}</p>
                            <p class="text-sm text-indigo-300">{{ item.quiz_title }}</p>
                            <p v-if="item.group_name" class="text-xs text-slate-500">
                                {{ item.group_name }}
                                <span v-if="item.teacher_name"> · Prof. {{ item.teacher_name }}</span>
                            </p>
                        </div>
                        <div class="flex items-center gap-3">
                            <span class="px-3 py-1 rounded bg-slate-800 text-sm font-semibold text-emerald-400">
                                {{ item.score }}%
                            </span>
                            <button @click="viewIndividualResult(item.id)" type="button" class="px-3 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-xs text-white">
                                Ver detalle
                            </button>
                        </div>
                    </div>
                </div>

                <!-- panel de detalle individual -->
                <div v-if="individualResult" class="p-4 bg-slate-900 rounded-lg border border-indigo-500 space-y-2 mt-4">
                    <div class="flex justify-between items-center">
                        <h3 class="font-semibold text-indigo-300">
                            {{ individualResult.attempt.quiz_title }} — {{ individualResult.attempt.student_name }} ({{ individualResult.summary.score }}%)
                        </h3>

                        <button @click="individualResult = null" type="button" class="text-xs text-slate-400">Cerrar ✕</button>
                    </div>
                    <div v-for="(d, i) in individualResult.details" :key="d.question_id" class="text-sm border-t border-slate-800 pt-2">
                        <p class="text-white">{{ i + 1 }}. {{ d.question_text }}</p>
                        <p :class="d.is_correct ? 'text-emerald-400' : 'text-rose-400'">
                            Eligió: {{ d.selected_option_text }} ({{ d.is_correct ? 'Correcta' : 'Incorrecta' }})
                        </p>
                        <p v-if="!d.is_correct" class="text-xs text-emerald-300">Correcta: {{ d.correct_option_text }}</p>
                    </div>
                </div>
            </section>
        </div>
    </div>
</template>

<script setup lang="ts">
const config = useRuntimeConfig();
const apiBase = config.public.apiBase;

interface User {
    id: number;
    name: string;
    email: string;
    role: 'teacher' | 'student';
}

// estado de sesion
const currentUser = ref<User | null>(null);
const authToken = ref('');
const authMode = ref<'login' | 'register'>('login');
const authForm = reactive({
    name: '',
    email: '',
    password: '',
    role: 'student' as 'teacher' | 'student'
});
const authError = ref('');
const isAuthenticating = ref(false);

// navegacion, grupo abierto y filtros
const activeTab = ref<'groups' | 'manage' | 'take' | 'history'>('groups');
const openedGroup = ref<any>(null);
const selectedGroupFilter = ref<number>(0);
const historyGroupFilter = ref<number>(0);

// datos cargados del backend
const groups = ref<any[]>([]);
const quizzes = ref<any[]>([]);
const attempts = ref<any[]>([]);

// crear grupo (profe) y unirse (alumno)
const newGroup = reactive({ name: '', description: '' });
const isCreatingGroup = ref(false);
const groupFeedback = ref('');
const groupIsError = ref(false);
const copiedCode = ref('');

const joinCode = ref('');
const isJoiningGroup = ref(false);
const joinFeedback = ref('');
const joinIsError = ref(false);

// crear cuestionario (profe)
const feedback = ref('');
const isSaving = ref(false);
const isError = ref(false);

// contestar examen y temporizador (alumno)
const activeQuiz = ref<any>(null);
const selectedAnswers = reactive<Record<number, number>>({});
const isSubmitting = ref(false);
const takeError = ref('');
const attemptResult = ref<any>(null);
const individualResult = ref<any>(null);
const timeLeftSeconds = ref(0);
const wasTimeExpired = ref(false);
let timerInterval: ReturnType<typeof setInterval> | null = null;

// headers con el token jwt para todas las peticiones privadas
const getAuthHeaders = () => ({
    Authorization: `Bearer ${authToken.value}`
});

const filteredQuizzes = computed(() => {
    if (selectedGroupFilter.value === 0) return quizzes.value;
    return quizzes.value.filter((q: any) => q.group_id === selectedGroupFilter.value);
});

// examenes que pertenecen unicamente al grupo abierto
const openedGroupQuizzes = computed(() => {
    if (!openedGroup.value) return [];
    return quizzes.value.filter((q: any) => q.group_id === openedGroup.value.id);
});

// formato MM:SS para mostrar el temporizador
const formattedTimeLeft = computed(() => {
    const mins = Math.floor(timeLeftSeconds.value / 60);
    const secs = timeLeftSeconds.value % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
});

const stopTimer = () => {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
};

const startTimer = (minutes: number) => {
    stopTimer();
    timeLeftSeconds.value = Math.max(1, minutes) * 60;
    timerInterval = setInterval(() => {
        if (timeLeftSeconds.value > 0) {
            timeLeftSeconds.value -= 1;
        }
        if (timeLeftSeconds.value === 0) {
            stopTimer();
            submitAttempt(true);
        }
    }, 1000);
};

const createBlankQuestion = () => ({
    question_text: '',
    points: 10,
    options: [
        { option_text: '', is_correct: true },
        { option_text: '', is_correct: false },
        { option_text: '', is_correct: false }
    ]
});

const newQuiz = reactive({
    group_id: 0,
    time_limit_minutes: 10,
    title: '',
    description: '',
    questions: [createBlankQuestion()]
});

const switchAuthMode = (mode: 'login' | 'register') => {
    authMode.value = mode;
    authError.value = '';
};

const openTeacherGroupsTab = () => {
    activeTab.value = 'groups';
    openedGroup.value = null;
};

const openManageTab = () => {
    activeTab.value = 'manage';
    openedGroup.value = null;
};

const openStudentGroupsTab = () => {
    stopTimer();
    activeTab.value = 'take';
    openedGroup.value = null;
    activeQuiz.value = null;
    attemptResult.value = null;
    takeError.value = '';
};

const addQuestion = () => {
    newQuiz.questions.push(createBlankQuestion());
};

const removeQuestion = (index: number) => {
    newQuiz.questions.splice(index, 1);
};

const setCorrectOption = (qIndex: number, oIndex: number) => {
    const question = newQuiz.questions[qIndex];
    if (!question) return;
    question.options.forEach((opt, idx) => {
        opt.is_correct = idx === oIndex;
    });
};

// carga grupos, examenes e intentos del usuario actual
const loadAllData = async () => {
    await Promise.all([fetchGroups(), fetchQuizzes(), fetchAttempts()]);
};

const fetchGroups = async () => {
    if (!authToken.value) return;
    try {
        groups.value = await $fetch(`${apiBase}/api/groups`, {
            headers: getAuthHeaders()
        });
        if (currentUser.value?.role === 'teacher' && groups.value.length > 0 && newQuiz.group_id === 0) {
            newQuiz.group_id = groups.value[0].id;
        }
        // actualiza contadores si hay un grupo abierto
        if (openedGroup.value) {
            const refreshed = groups.value.find((g: any) => g.id === openedGroup.value.id);
            openedGroup.value = refreshed || null;
        }
    } catch (e: any) {
        if (e?.statusCode === 401) logout();
        console.error('Error cargando grupos:', e);
    }
};

const fetchQuizzes = async () => {
    if (!authToken.value) return;
    try {
        quizzes.value = await $fetch(`${apiBase}/api/quizzes`, {
            headers: getAuthHeaders()
        });
    } catch (e: any) {
        if (e?.statusCode === 401) logout();
        console.error('Error cargando quizzes:', e);
    }
};

const fetchAttempts = async () => {
    if (!authToken.value) return;
    try {
        const query =
            currentUser.value?.role === 'teacher' && historyGroupFilter.value > 0
                ? `?group_id=${historyGroupFilter.value}`
                : '';
        attempts.value = await $fetch(`${apiBase}/api/attempts${query}`, {
            headers: getAuthHeaders()
        });
    } catch (e: any) {
        if (e?.statusCode === 401) logout();
        console.error('Error cargando intentos:', e);
    }
};

// iniciar sesion o registrar cuenta
const submitAuth = async () => {
    if (isAuthenticating.value) return;
    authError.value = '';
    isAuthenticating.value = true;

    try {
        const endpoint = authMode.value === 'login' ? '/api/auth/login' : '/api/auth/register';
        const body =
            authMode.value === 'login'
                ? { email: authForm.email, password: authForm.password }
                : authForm;

        const res: any = await $fetch(`${apiBase}${endpoint}`, {
            method: 'POST',
            body
        });

        authToken.value = res.token;
        currentUser.value = res.user;
        sessionStorage.setItem('quizcloud_token', res.token);
        sessionStorage.setItem('quizcloud_user', JSON.stringify(res.user));

        authForm.password = '';
        openedGroup.value = null;
        selectedGroupFilter.value = 0;
        historyGroupFilter.value = 0;
        activeTab.value = res.user.role === 'teacher' ? 'groups' : 'take';

        await loadAllData();
    } catch (err: any) {
        authError.value = err?.data?.error || 'Revisa tus datos e intenta de nuevo.';
    } finally {
        isAuthenticating.value = false;
    }
};

const logout = () => {
    stopTimer();
    currentUser.value = null;
    authToken.value = '';
    sessionStorage.removeItem('quizcloud_token');
    sessionStorage.removeItem('quizcloud_user');
    groups.value = [];
    quizzes.value = [];
    attempts.value = [];
    openedGroup.value = null;
    activeQuiz.value = null;
    attemptResult.value = null;
    individualResult.value = null;
    newQuiz.group_id = 0;
    joinCode.value = '';
    joinFeedback.value = '';
    joinIsError.value = false;
    groupFeedback.value = '';
    groupIsError.value = false;
    feedback.value = '';
    isError.value = false;
    takeError.value = '';
};


// acciones de grupos
const createGroup = async () => {
    if (isCreatingGroup.value) return;
    groupFeedback.value = '';
    groupIsError.value = false;
    isCreatingGroup.value = true;

    try {
        const res: any = await $fetch(`${apiBase}/api/groups`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: newGroup
        });
        groupFeedback.value = `Grupo "${res.group.name}" creado. Código: ${res.group.code}`;
        newGroup.name = '';
        newGroup.description = '';
        await fetchGroups();
    } catch (err: any) {
        groupIsError.value = true;
        groupFeedback.value = err?.data?.error || 'No se pudo crear el grupo.';
    } finally {
        isCreatingGroup.value = false;
    }
};

const copyGroupCode = async (code: string) => {
    await navigator.clipboard.writeText(code);
    copiedCode.value = code;
    setTimeout(() => {
        copiedCode.value = '';
    }, 2000);
};

const goCreateQuizForGroup = (groupId: number) => {
    newQuiz.group_id = groupId;
    openedGroup.value = null;
    activeTab.value = 'manage';
};

const deleteGroup = async (id: number, name: string) => {
    if (!window.confirm(`¿Eliminar el grupo "${name}" y sus exámenes?`)) return;
    try {
        await $fetch(`${apiBase}/api/groups/${id}`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });
        if (openedGroup.value?.id === id) openedGroup.value = null;
        if (newQuiz.group_id === id) newQuiz.group_id = 0;
        if (selectedGroupFilter.value === id) selectedGroupFilter.value = 0;
        await loadAllData();
    } catch (err) {
        console.error('Error al eliminar grupo:', err);
    }
};

const joinGroup = async () => {
    if (isJoiningGroup.value) return;
    joinFeedback.value = '';
    joinIsError.value = false;
    isJoiningGroup.value = true;

    try {
        const res: any = await $fetch(`${apiBase}/api/groups/join`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: { code: joinCode.value }
        });
        joinFeedback.value = res.message || 'Te uniste al grupo.';
        joinCode.value = '';
        await loadAllData();
    } catch (err: any) {
        joinIsError.value = true;
        joinFeedback.value = err?.data?.error || 'Código no válido.';
    } finally {
        isJoiningGroup.value = false;
    }
};

// acciones de cuestionarios
const saveQuiz = async () => {
    if (isSaving.value) return;
    feedback.value = '';
    isError.value = false;
    isSaving.value = true;

    try {
        await $fetch(`${apiBase}/api/quizzes`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: newQuiz
        });
        feedback.value = '¡Cuestionario guardado exitosamente';
        newQuiz.title = '';
        newQuiz.description = '';
        newQuiz.time_limit_minutes = 10;
        newQuiz.questions = [createBlankQuestion()];
        await loadAllData();
    } catch (err: any) {
        isError.value = true;
        feedback.value = err?.data?.error || 'Error al guardar: llena todos los campos.';
    } finally {
        isSaving.value = false;
    }
};

const deleteQuiz = async (id: number, title: string) => {
    if (!window.confirm(`¿Eliminar "${title}"?`)) return;
    try {
        await $fetch(`${apiBase}/api/quizzes/${id}`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });
        await loadAllData();
    } catch (err) {
        console.error('Error al eliminar cuestionario:', err);
    }
};

// acciones de intentos
const startQuiz = async (id: number) => {
    takeError.value = '';
    attemptResult.value = null;
    wasTimeExpired.value = false;
    for (const key of Object.keys(selectedAnswers)) {
        delete selectedAnswers[Number(key)];
    }
    try {
        activeQuiz.value = await $fetch(`${apiBase}/api/quizzes/${id}`, {
            headers: getAuthHeaders()
        });
        activeTab.value = 'take';
        startTimer(activeQuiz.value.time_limit_minutes || 10);
    } catch (err: any) {
        takeError.value = err?.data?.error || 'No se pudo cargar el cuestionario.';
    }
};

const exitActiveQuiz = () => {
    stopTimer();
    activeQuiz.value = null;
    attemptResult.value = null;
    wasTimeExpired.value = false;
    takeError.value = '';
};

const submitAttempt = async (timeExpired = false) => {
    const isExpired = timeExpired === true;
    if (!activeQuiz.value || isSubmitting.value) return;
    takeError.value = '';

    const answers = activeQuiz.value.questions
        .filter((q: any) => selectedAnswers[q.id] !== undefined)
        .map((q: any) => ({
            question_id: q.id,
            selected_option_id: selectedAnswers[q.id]
        }));

    if (!isExpired && answers.length < activeQuiz.value.questions.length) {
        takeError.value = 'Contesta todas las preguntas antes de enviar.';
        return;
    }

    isSubmitting.value = true;
    try {
        attemptResult.value = await $fetch(`${apiBase}/api/attempts`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: {
                quiz_id: activeQuiz.value.id,
                answers,
                time_expired: isExpired
            }
        });
        stopTimer();
        wasTimeExpired.value = isExpired;
        await Promise.all([fetchQuizzes(), fetchAttempts()]);
    } catch (err: any) {
        takeError.value = err?.data?.error || 'Error al enviar tus respuestas.';
    } finally {
        isSubmitting.value = false;
    }
};

const openHistoryTab = async () => {
    stopTimer();
    activeTab.value = 'history';
    openedGroup.value = null;
    individualResult.value = null;
    await fetchAttempts();
};

const openAttemptFromQuiz = async (attemptId: number) => {
    activeTab.value = 'history';
    openedGroup.value = null;
    await fetchAttempts();
    await viewIndividualResult(attemptId);
};

const viewIndividualResult = async (attemptId: number) => {
    try {
        individualResult.value = await $fetch(`${apiBase}/api/results/${attemptId}`, {
            headers: getAuthHeaders()
        });
    } catch (e) {
        console.error('Error cargando resultado individual:', e);
    }
};

// al abrir la pagina revisa si hay sesion activa en esta pestaña
onMounted(async () => {
    const savedToken = sessionStorage.getItem('quizcloud_token');
    const savedUser = sessionStorage.getItem('quizcloud_user');
    if (savedToken && savedUser) {
        try {
            authToken.value = savedToken;
            currentUser.value = JSON.parse(savedUser);
            activeTab.value = currentUser.value?.role === 'teacher' ? 'groups' : 'take';
            await loadAllData();
        } catch {
            logout();
        }
    }
});

onUnmounted(() => {
    stopTimer();
});
</script>
